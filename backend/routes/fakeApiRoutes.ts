import express from "express";
import {
  getDogs,
  getCats,
  getBirds,
  sendHackyformerHighScore,
  getHackyformerHighScores,
  createPassChase,
  submitPassChase,
  createPassChaseR,
  submitPassChaseR
} from "../controllers/fakeApiController";

const router = express.Router();

router.get("/dogs", getDogs);
router.get("/cats", getCats);
router.get("/birds", getBirds);
router.get("/hackyformer/high-scores", getHackyformerHighScores);
router.post("/hackyformer/high-scores", sendHackyformerHighScore);
router.post("/passchase/make", createPassChase);
router.post("/passchase/submit", submitPassChase);
router.post("/passchase/make-r", createPassChaseR);
router.post("/passchase/submit-r", submitPassChaseR);

export default router;
