const express = require('express');
const router = express.Router();
const Note = require('../models/Note');
const { authenticateToken } = require('../middleware/authMiddleware');
const appEvents = require('../events/eventEmitter');

// Apply authentication middleware to all note routes
router.use(authenticateToken);

// GET /api/notes - Get all notes for the authenticated user
router.get('/', async (req, res) => {
  try {
    const notes = await Note.find({ owner: req.user.id });
    return res.status(200).json(notes);
  } catch (err) {
    console.error('Fetch notes error:', err);
    return res.status(500).json({
      message: 'Failed to retrieve notes'
    });
  }
});

// GET /api/notes/:id - Get a specific note by ID
router.get('/:id', async (req, res) => {
  try {
    const note = await Note.findById(req.params.id);
    if (!note) {
      return res.status(404).json({
        message: 'Note not found'
      });
    }

    // RBAC / Ownership verification
    if (note.owner !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        message: 'Access denied: you do not own this note'
      });
    }

    return res.status(200).json(note);
  } catch (err) {
    console.error('Get note error:', err);
    return res.status(500).json({
      message: 'Failed to retrieve note'
    });
  }
});

// POST /api/notes - Create a new note
router.post('/', async (req, res) => {
  try {
    const { title, content } = req.body;

    if (!title || !content) {
      return res.status(400).json({
        message: 'Title and content are required'
      });
    }

    const newNote = await Note.create({
      title,
      content,
      owner: req.user.id
    });

    // Emit event via EventEmitter
    appEvents.emit('note:created', newNote);

    return res.status(201).json(newNote);
  } catch (err) {
    console.error('Create note error:', err);
    return res.status(500).json({
      message: 'Failed to create note'
    });
  }
});

// PUT /api/notes/:id - Update an existing note
router.put('/:id', async (req, res) => {
  try {
    const note = await Note.findById(req.params.id);
    if (!note) {
      return res.status(404).json({
        message: 'Note not found'
      });
    }

    // Ownership check
    if (note.owner !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        message: 'Access denied: you do not own this note'
      });
    }

    const { title, content } = req.body;
    const updatedNote = await Note.findByIdAndUpdate(
      req.params.id,
      {
        ...(title !== undefined && { title }),
        ...(content !== undefined && { content })
      },
      { new: true }
    );

    // Emit event via EventEmitter
    appEvents.emit('note:updated', updatedNote);

    return res.status(200).json(updatedNote);
  } catch (err) {
    console.error('Update note error:', err);
    return res.status(500).json({
      message: 'Failed to update note'
    });
  }
});

// DELETE /api/notes/:id - Delete a note
router.delete('/:id', async (req, res) => {
  try {
    const note = await Note.findById(req.params.id);
    if (!note) {
      return res.status(404).json({
        message: 'Note not found'
      });
    }

    // Ownership check
    if (note.owner !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        message: 'Access denied: you do not own this note'
      });
    }

    await Note.findByIdAndDelete(req.params.id);

    // Emit event via EventEmitter
    appEvents.emit('note:deleted', req.params.id);

    return res.status(200).json({
      message: 'Note deleted successfully'
    });
  } catch (err) {
    console.error('Delete note error:', err);
    return res.status(500).json({
      message: 'Failed to delete note'
    });
  }
});

module.exports = router;
