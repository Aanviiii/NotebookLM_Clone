import "dotenv/config";

import express from "express";
import multer from "multer";
import cors from "cors";

import { indexDocument, askQuestion } from "./rag.js";

const app = express();

app.use(cors());

app.use(express.json());


// ============================
// Multer Setup
// ============================

const upload = multer({
    dest: "uploads/",
});


// ============================
// Health Route
// ============================

app.get("/", (req, res) => {
    res.json({
        message: "NotebookLM Cloning API Running",
    });
});


// ============================
// Upload PDF Route
// ============================

app.post(
    "/upload",
    upload.single("file"),
    async (req, res) => {

        try {

            if (!req.file) {
                return res.status(400).json({
                    error: "No file uploaded",
                });
            }

            const result = await indexDocument(req.file.path);

            res.json({
                success: true,
                message: "Document indexed successfully",
                chunks: result.chunks,
            });

        } catch (error) {

            console.log(error);

            res.status(500).json({
                error: error.message,
            });
        }
    }
);


// ============================
// Ask Question Route
// ============================

app.post("/ask", async (req, res) => {

    try {

        const { question } = req.body;

        if (!question) {
            return res.status(400).json({
                error: "Question is required",
            });
        }

        const answer = await askQuestion(question);

        res.json({
            success: true,
            answer,
        });

    } catch (error) {

        console.log(error);

        res.status(500).json({
            error: error.message,
        });
    }
});


// ============================
// Start Server
// ============================

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});