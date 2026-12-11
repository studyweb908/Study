import { FlashcardSet } from "../models/FlashcardSet.js";

export async function listFlashcardSets(req, res, next) {
  try {
    const sets = await FlashcardSet.findByUser(req.user.id);
    res.json({ success: true, sets });
  } catch (err) {
    next(err);
  }
}

export async function getFlashcardSet(req, res, next) {
  try {
    const set = await FlashcardSet.findOneByIdAndUser(req.params.id, req.user.id);
    if (!set) {
      return res.status(404).json({ success: false, message: "Flashcard set not found" });
    }
    res.json({ success: true, set });
  } catch (err) {
    next(err);
  }
}
