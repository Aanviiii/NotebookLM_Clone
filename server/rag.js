import OpenAI from "openai";

import { QdrantVectorStore } from "@langchain/qdrant";

import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";

import { extractPdfText } from "./utils/pdfLoader.js";

import { pipeline } from "@xenova/transformers";


// ============================
// Local Embedding Function
// ============================

const extractor = await pipeline(
    "feature-extraction",
    "Xenova/all-MiniLM-L6-v2"
);


class LocalEmbeddings {

    async embedDocuments(texts) {

        const embeddings = [];

        for (const text of texts) {

            const output = await extractor(text, {
                pooling: "mean",
                normalize: true,
            });

            embeddings.push(Array.from(output.data));
        }

        return embeddings;
    }


    async embedQuery(text) {

        const output = await extractor(text, {
            pooling: "mean",
            normalize: true,
        });

        return Array.from(output.data);
    }
}


const embeddings = new LocalEmbeddings();

const COLLECTION_NAME = "notebooklm_collection";


// ============================
// Upload + Index Document
// ============================

export async function indexDocument(filePath) {

    const rawText = await extractPdfText(filePath);

    // Chunking Strategy
    const splitter = new RecursiveCharacterTextSplitter({
        chunkSize: 1000,
        chunkOverlap: 200,
    });

    const splitDocs = await splitter.createDocuments([rawText]);

    // Store in Qdrant
    await QdrantVectorStore.fromDocuments(
        splitDocs,
        embeddings,
        {
            url: process.env.QDRANT_URL,
            apiKey: process.env.QDRANT_API_KEY,
            collectionName: COLLECTION_NAME,
        }
    );

    return {
        success: true,
        chunks: splitDocs.length,
    };
}


// ============================
// Ask Question
// ============================

export async function askQuestion(question) {

    const vectorStore =
        await QdrantVectorStore.fromExistingCollection(
            embeddings,
            {
                url: process.env.QDRANT_URL,
                apiKey: process.env.QDRANT_API_KEY,
                collectionName: COLLECTION_NAME,
            }
        );

    const retriever = vectorStore.asRetriever({
        k: 4,
    });

    const relevantDocs = await retriever.invoke(question);

    const context = relevantDocs
        .map((doc) => doc.pageContent)
        .join("\n\n");


    const client = new OpenAI({
        apiKey: process.env.OPENROUTER_API_KEY,
        baseURL: "https://openrouter.ai/api/v1",
    });


    const response = await client.chat.completions.create({
        model: "openai/gpt-oss-20b:free",

        messages: [
            {
                role: "system",
                content: `
You are a RAG AI assistant.

Answer ONLY using the provided document context.

If the answer is not present in the context,
say:
"I could not find this information in the document."

Context:
${context}
        `,
            },
            {
                role: "user",
                content: question,
            },
        ],
    });

    return response.choices[0].message.content;
}