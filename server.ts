
import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { rateLimit } from 'express-rate-limit';
import admin from 'firebase-admin';

admin.initializeApp({
  credential: admin.credential.applicationDefault()
});

const db = admin.firestore();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Define rate limiter
const limiter = rateLimit({
	windowMs: 15 * 60 * 1000, 
	limit: 100,
	standardHeaders: 'draft-8',
	legacyHeaders: false,
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));
  
  // Apply rate limiter to all API routes
  app.use('/api/', limiter);

  // Credit management endpoint
  app.post("/api/decrement-credit", async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const token = authHeader.split('Bearer ')[1];
    
    try {
      const decoded = await admin.auth().verifyIdToken(token);
      const uid = decoded.uid;
      const userRef = db.collection('Users').doc(uid);
      const userSnap = await userRef.get();
      
      if (!userSnap.exists) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      const userData = userSnap.data();
      if (userData?.isPro) {
        return res.json({ success: true, creditsRemaining: 'unlimited' });
      }
      
      const currentCredits = userData?.credits || 0;
      if (currentCredits < 1) {
        return res.status(402).json({ error: 'Insufficient credits' });
      }
      
      await userRef.update({ credits: currentCredits - 1 });
      return res.json({ success: true, creditsRemaining: currentCredits - 1 });
      
    } catch (error) {
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
