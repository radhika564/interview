import { Router } from 'express';
import multer from 'multer';
import { extractText } from 'unpdf';
import { db } from '../db/store.ts';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.ts';
import { analyzeResumeWithGemini } from '../services/geminiService.ts';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

export const resumeRouter = Router();

resumeRouter.post('/resume/analyze', requireAuth, upload.single('resume'), async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const roleLabel =
      req.body?.targetRole?.trim() ||
      (user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole);

    let extractedText = '';
    let fileName = 'Uploaded_Resume.pdf';

    if (req.file) {
      fileName = req.file.originalname || fileName;
      const isPdf =
        req.file.mimetype === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        res.status(400).json({ error: 'Only PDF resume files (.pdf) are supported.' });
        return;
      }
      const parsed = await extractText(new Uint8Array(req.file.buffer), { mergePages: true });
      extractedText = Array.isArray(parsed.text) ? parsed.text.join('\n') : String(parsed.text || '');
    } else if (typeof req.body?.resumeText === 'string' && req.body.resumeText.trim().length > 40) {
      extractedText = req.body.resumeText.trim();
      fileName = req.body.fileName?.trim() || 'Pasted_Resume_Content.pdf';
    } else {
      res.status(400).json({ error: 'Please upload a PDF resume file to analyze.' });
      return;
    }

    extractedText = extractedText.replace(/\s+/g, ' ').trim();
    if (extractedText.length < 30) {
      res.status(400).json({
        error: 'Could not extract sufficient readable text from this PDF. Ensure it is a text-based PDF rather than a scanned image.',
      });
      return;
    }

    const analysis = await analyzeResumeWithGemini(extractedText, roleLabel);
    const record = await db.createResumeAnalysis({
      id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: user.id,
      fileName,
      targetRole: roleLabel,
      extractedText,
      ...analysis,
      createdAt: new Date().toISOString(),
    });

    await db.addNotification({
      id: `notif_${Date.now()}`,
      userId: user.id,
      title: 'Resume Compatibility Analyzed',
      message: `${fileName} scored ${record.compatibilityScore}% compatibility for ${roleLabel}.`,
      module: 'resume',
      read: false,
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({ analysis: record });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Resume analysis failed.' });
  }
});

resumeRouter.get('/resume/history', requireAuth, async (req: AuthenticatedRequest, res) => {
  const analyses = await db.getResumesByUser(req.user!.id);
  res.json({ analyses });
});

resumeRouter.get('/resume/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const analysis = await db.getResumeById(String(req.params.id));
  if (!analysis || analysis.userId !== req.user!.id) {
    res.status(404).json({ error: 'Resume analysis not found.' });
    return;
  }
  res.json({ analysis });
});
