// const express = require('express');
// const fs = require('fs');
// const path = require('path');
// const jwt = require('jsonwebtoken');
import fs from 'fs/promises'
import { existsSync, stat } from 'fs'
import path from 'path'
import { authTheToken } from '../sikkerhet.js'
import { imageSizeFromFile } from 'image-size/fromFile'

// const app = express();

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
// const PORT = process.env.PORT || 3000;
const IMAGES_DIR = path.resolve(process.env.IMAGES_DIR || './priv/img');
const VIDEOS_DIR = path.resolve(process.env.VIDEOS_DIR || './priv/vid');
// const JWT_SECRET = process.env.JWT_SECRET; // always supply via env, never hard-code

// if (!JWT_SECRET) {
//   console.error('Missing JWT_SECRET environment variable.');
//   process.exit(1);
// }

for (const dir of [IMAGES_DIR, VIDEOS_DIR]) {
  if (!existsSync(dir)) {
    console.error(`Media directory not found: ${dir}`);
    process.exit(1);
  }
}

// ---------------------------------------------------------------------------
// JWT middleware — validates "Authorization: Bearer <token>"
// ---------------------------------------------------------------------------
// function requireBearerToken(req, res, next) {
//   const header = req.headers.authorization;

//   if (!header || !header.startsWith('Bearer ')) {
//     return res.status(401).json({ error: 'Missing or malformed Authorization header.' });
//   }

//   const token = header.slice('Bearer '.length).trim();
//   if (!token) {
//     return res.status(401).json({ error: 'Empty bearer token.' });
//   }

//   try {
//     req.user = jwt.verify(token, JWT_SECRET);
//     next();
//   } catch (err) {
//     const reason =
//       err.name === 'TokenExpiredError' ? 'Token expired.' :
//       err.name === 'JsonWebTokenError' ? 'Invalid token.' :
//       'Token verification failed.';
//     return res.status(401).json({ error: reason });
//   }
// }

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

// Makes sure the resolved path stays inside the given base directory,
// blocking "../" path-traversal attempts.
function safeJoin(baseDir, requestPath) {
  const resolved = path.resolve(baseDir, requestPath);
  const baseWithSep = baseDir.endsWith(path.sep) ? baseDir : baseDir + path.sep;
  if (resolved !== baseDir && !resolved.startsWith(baseWithSep)) {
    return null;
  }
  return resolved;
}

// Allowed file extensions per media type (whitelists, so we never serve
// arbitrary files)
const ALLOWED_EXTENSIONS = {
  image: new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp']),
  video: new Set(['.mp4', '.webm', '.mkv', '.mov']),
};

const MEDIA_DIRS = {
  image: { dir: IMAGES_DIR, mount: '/images/*' },
  video: { dir: VIDEOS_DIR, mount: '/videos/*' },
};

// Generic media route factory: authenticated, path-safe, extension-whitelisted
// file serving from a directory.
function serveMedia(mediaType) {
  const { dir } = MEDIA_DIRS[mediaType];
  const allowedExtensions = ALLOWED_EXTENSIONS[mediaType];

  return (req, res, next) => {
    const relativePath = req.params[0]; // wildcard capture, e.g. "cat.jpg"
    const filePath = safeJoin(dir, relativePath);

    if (!filePath) {
      return res.status(400).json({ error: 'Invalid path.' });
    }

    if (!allowedExtensions.has(path.extname(filePath).toLowerCase())) {
      return res.status(415).json({ error: 'Unsupported file type.' });
    }
    stat(filePath, (err, stat) => {
      if (err || !stat.isFile()) {
        return res.status(404).json({ error: 'File not found.' });
      }

      // Videos benefit hugely from Range support: browsers seek and stream
      // via HTTP range requests, and res.sendFile enables it automatically
      // when the underlying response supports it. No extra code needed here.
      res.sendFile(filePath, (sendErr) => {
        if (sendErr) {
          res.end();
        }
      });
    });
  };
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------
export default function configure(router) {

  router.get('/imglist', authTheToken, async function (req, res, next) {
    const z = path.join(path.resolve(), 'priv', 'img')
    const files = await fs.readdir(z)
    const folders = []
    for (let i = 0; i < files.length; i++) {
      try {
        const p = path.join(z, files[i])
        const st = await fs.lstat(p)
        if (st.isDirectory()) folders.push(files[i])
      }
      catch {
        console.warn('lstat failed', files[i])
      }
    }
    return res.json({
      folders
    })
  })

  router.get('/imglist/:cat', authTheToken, async function (req, res, next) {
    const cat = req.params.cat
    const z = path.join(path.resolve(), 'priv', 'img', cat)
    const result = []
    const dir = await fs.readdir(z)
    const files = dir.filter((file) => /.jpg$/.test(file) || /.png$/.test(file))
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const dim = await imageSizeFromFile(path.join(z, file))
      const p = path.join('images', cat, file)
      result.push({
        path: `/${p}`,
        fileName: file,
        width: dim.width,
        height: dim.height
      })
    }
    return res.json({
      files: result
    })
  })

  router.get('/vidlist', authTheToken, async function (req, res, next) {
    const z = path.join(path.resolve(), 'priv', 'vid')
    const files = await fs.readdir(z)
    const folders = []
    for (let i = 0; i < files.length; i++) {
      try {
        const p = path.join(z, files[i])
        const st = await fs.lstat(p)
        if (st.isDirectory()) folders.push(files[i])
      }
      catch {
        console.warn('lstat failed', files[i])
      }
    }
    return res.json({
      folders
    })
  })

  router.get('/vidlist/:cat', authTheToken, async function (req, res, next) {
    const cat = req.params.cat
    const z = path.join(path.resolve(), 'priv', 'vid', cat)
    const result = []
    const dir = await fs.readdir(z)
    const files = dir.filter((file) => /.mp4$/.test(file) || /.mov$/.test(file))
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      // const dim = await imageSizeFromFile(path.join(z, file))
      const p = path.join('videos', cat, file)
      result.push({
        path: `/${p}`,
        fileName: file,
        // width: dim.width,
        // height: dim.height
      })
    }
    return res.json({
      files: result
    })
  })

  for (const [mediaType, { mount }] of Object.entries(MEDIA_DIRS)) {
    router.get(mount, authTheToken, serveMedia(mediaType));
  }
}

// Optional: dev-only helper to mint a test token
// app.post('/auth/token', express.json(), (req, res) => {
//   const { sub, role } = req.body ?? {};
//   if (!sub) return res.status(400).json({ error: 'sub is required.' });
//   const token = jwt.sign({ sub, role: role ?? 'viewer' }, JWT_SECRET, {
//     expiresIn: '1h',
//   });
//   res.json({ token });
// });

// Central error handler
// app.use((err, req, res, next) => {
//   console.error(err);
//   res.status(500).json({ error: 'Internal server error.' });
// });

// app.listen(PORT, () => {
//   console.log(`Media server listening on http://localhost:${PORT}`);
//   console.log(`Serving images from: ${IMAGES_DIR}`);
//   console.log(`Serving videos from: ${VIDEOS_DIR}`);
// });
