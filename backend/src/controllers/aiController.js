import mongoose from "mongoose";
import axios from "axios";
import { GoogleGenerativeAI } from "@google/generative-ai";
import Flashcard from "../models/Flashcard.js";
import ChatSession from "../models/ChatSession.js";
import Document from "../models/Document.js";
import SystemSetting from "../models/SystemSetting.js";

const isHexObjectId = (val) => typeof val === "string" && /^[a-fA-F0-9]{24}$/.test(val);

const GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-flash-latest", "gemini-3-flash-preview"];

const getGeminiApiKey = async () => {
  const envKey = (
    process.env.GEMINI_API_KEY ||
    process.env.gemini_api_Key ||
    process.env.gemini_api_key ||
    ''
  ).trim();
  if (envKey) return envKey;

  // Fall back to the key configured from the admin System Settings screen.
  try {
    const settings = await SystemSetting.findOne().select('+geminiApiKey');
    return (settings?.geminiApiKey || '').trim();
  } catch {
    return '';
  }
};

const recordTokenUsage = async (tokens) => {
  if (!tokens || typeof tokens !== "number" || tokens <= 0) return;
  try {
    await SystemSetting.findOneAndUpdate({}, { $inc: { tokensUsed: tokens } }, { upsert: true });
  } catch (err) {
    console.warn("Failed to record token usage:", err.message);
  }
};

const toGeminiContents = (messages, attachment = null) => {
  const valid = (messages || [])
    .filter((m) => m && m.content && (m.role === "user" || m.role === "assistant"))
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      text: String(m.content)
    }));

  // Gemini requires the first turn in contents to be 'user'
  const firstUserIdx = valid.findIndex((m) => m.role === "user");
  const sliced = firstUserIdx >= 0 ? valid.slice(firstUserIdx) : [];

  const merged = [];
  for (const item of sliced) {
    if (merged.length > 0 && merged[merged.length - 1].role === item.role) {
      merged[merged.length - 1].parts[0].text += `\n\n${item.text}`;
    } else {
      merged.push({ role: item.role, parts: [{ text: item.text }] });
    }
  }

  if (attachment && attachment.data && attachment.mimeType && merged.length > 0) {
    const lastTurn = merged[merged.length - 1];
    if (lastTurn.role === "user") {
      lastTurn.parts.push({
        inlineData: {
          mimeType: attachment.mimeType,
          data: attachment.data
        }
      });
    }
  }

  return merged;
};

const callGemini = async ({ systemInstruction, messages, prompt, attachment = null, jsonMode = false, temperature = 0.7 }) => {
  const apiKey = await getGeminiApiKey();
  if (!apiKey) return null;

  const genAI = new GoogleGenerativeAI(apiKey);
  let lastError;

  for (const modelName of GEMINI_MODELS) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        ...(systemInstruction ? { systemInstruction } : {}),
        generationConfig: {
          temperature,
          ...(jsonMode ? { responseMimeType: "application/json" } : {})
        }
      });

      const contents = messages
        ? toGeminiContents(messages, attachment)
        : [
            {
              role: "user",
              parts: [
                { text: prompt || "" },
                ...(attachment && attachment.data && attachment.mimeType
                  ? [{ inlineData: { mimeType: attachment.mimeType, data: attachment.data } }]
                  : [])
              ]
            }
          ];

      const result = await model.generateContent({ contents });

      const totalTokens = result.response?.usageMetadata?.totalTokenCount;
      await recordTokenUsage(totalTokens);

      return result.response.text();
    } catch (err) {
      lastError = err;
      const msg = String(err?.message || "");
      const isRetryableModelErr = msg.includes("404") || msg.includes("503") || msg.includes("not found");
      if (!isRetryableModelErr) throw err;
    }
  }

  throw lastError;
};

/**
 * @desc    Generate flashcards using Gemini AI (with Groq fallback)
 * @route   POST /api/v1/ai/flashcards/generate
 */
export const generateFlashcards = async (req, res) => {
  try {
    const { notes = "", attachment = null } = req.body;
    const hasNotes = typeof notes === "string" && notes.trim().length > 0;
    const hasAttachment = Boolean(attachment && attachment.data && attachment.mimeType);

    if (!hasNotes && !hasAttachment) {
      return res.status(400).json({ success: false, message: "Please provide notes or upload a PDF/file." });
    }

    const prompt = `
      Act as an expert educator. Convert the provided lecture notes${hasAttachment ? " and attached document" : ""} into a structured JSON object.
      The object must contain a key named "cards" which is an array of flashcard objects.
      Each flashcard object MUST have exactly three fields: "question", "answer", and "deck".
      Give "deck" a concise subject/topic name inferred from the content.
      ${hasNotes ? `Notes:\n${notes.trim()}` : `Generate comprehensive study flashcards covering the key concepts, definitions, and important facts from the attached document (${attachment.name || "uploaded file"}).`}
    `;

    let rawContent = await callGemini({
      systemInstruction: "You are a helpful assistant that outputs only valid JSON.",
      prompt,
      attachment,
      jsonMode: true,
      temperature: 0.5
    });

    if (!rawContent) {
      if (hasAttachment && !hasNotes) {
        return res.status(503).json({
          success: false,
          message: "Gemini AI service is unavailable to read PDF/image files right now."
        });
      }
      const apiKey = process.env.GROQ_API_KEY;
      const modelUrl = "https://api.groq.com/openai/v1/chat/completions";
      const response = await axios.post(
        modelUrl,
        {
          model: "openai/gpt-oss-20b",
          messages: [
            { role: "system", content: "You are a helpful assistant that outputs only valid JSON." },
            { role: "user", content: prompt },
          ],
          response_format: { type: "json_object" },
          temperature: 0.5,
        },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
        }
      );
      rawContent = response.data.choices[0].message.content;
    }

    const cleanedJson = String(rawContent).trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    const parsedData = JSON.parse(cleanedJson);
    let rawCards = parsedData.cards || parsedData.flashcards || [];

    // Map to OpenAPI contract format
    const formattedCards = rawCards
      .filter((card) => (card.question || card.q) && (card.answer || card.a))
      .map((card, index) => ({
        id: Date.now() + index,
        deck: card.deck || "General",
        question: card.question || card.q,
        answer: card.answer || card.a
      }));

    res.status(200).json(formattedCards);
  } catch (error) {
    console.error("AI Flashcards Error Details:", error.response?.data || error.message);
    res.status(500).json({ 
      success: false, 
      message: error.response?.data?.error?.message || error.message 
    });
  }
};

/**
 * @desc    Get all saved flashcards
 * @route   GET /api/v1/flashcards
 */
export const getFlashcards = async (req, res) => {
  try {
    const cards = await Flashcard.find({ userId: req.user.id });
    const formatted = cards.map((c) => ({
      id: c._id.toString(),
      _id: c._id.toString(),
      deck: c.subject || "General",
      subject: c.subject || "General",
      question: c.question,
      answer: c.answer,
      interval: c.interval ?? 0,
      easeFactor: c.easeFactor ?? 2.5,
      status: c.status || "New",
      nextReviewDate: c.nextReviewDate
    }));
    res.status(200).json(formatted);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Save flashcards array or single flashcard
 * @route   POST /api/v1/flashcards
 */
export const saveFlashcards = async (req, res) => {
  try {
    const body = req.body;
    let cardsArray = [];

    if (Array.isArray(body)) {
      cardsArray = body;
    } else if (body && Array.isArray(body.cards)) {
      cardsArray = body.cards;
    } else if (body && body.question) {
      cardsArray = [body];
    }

    if (cardsArray.length === 0) {
      return res.status(400).json({ success: false, message: "No flashcards provided" });
    }

    const savedCards = [];
    for (const c of cardsArray) {
      const cardId = c.id || c._id;
      if (isHexObjectId(cardId)) {
        const updated = await Flashcard.findOneAndUpdate(
          { _id: cardId, userId: req.user.id },
          {
            question: c.question,
            answer: c.answer,
            subject: c.deck || c.subject || "General"
          },
          { new: true }
        );
        if (updated) {
          savedCards.push(updated);
          continue;
        }
      }

      const created = await Flashcard.create({
        question: c.question,
        answer: c.answer,
        subject: c.deck || c.subject || "General",
        userId: req.user.id
      });
      savedCards.push(created);
    }

    res.status(201).json({
      success: true,
      message: "Flashcards saved successfully",
      data: savedCards
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Update a flashcard
 * @route   PUT /api/v1/flashcards/:id
 */
export const updateFlashcard = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid flashcard ID" });
    }
    const { question, answer, deck, subject, interval, easeFactor, status, nextReviewDate } = req.body;
    const updates = {};

    // Content fields are optional now so the review scheduler can persist just
    // SRS metadata without overwriting the card text.
    if (question !== undefined) updates.question = question;
    if (answer !== undefined) updates.answer = answer;
    if (deck !== undefined || subject !== undefined) {
      updates.subject = deck || subject || "General";
    }

    if (interval !== undefined) {
      const value = Number(interval);
      if (!Number.isFinite(value) || value < 0) {
        return res.status(400).json({ success: false, message: "interval must be a non-negative number" });
      }
      updates.interval = value;
    }

    if (easeFactor !== undefined) {
      const value = Number(easeFactor);
      if (!Number.isFinite(value) || value < 1.3 || value > 5) {
        return res.status(400).json({ success: false, message: "easeFactor must be between 1.3 and 5" });
      }
      updates.easeFactor = value;
    }

    if (status !== undefined) {
      if (!["New", "Learning", "Review", "Mastered"].includes(status)) {
        return res.status(400).json({ success: false, message: "Invalid flashcard status" });
      }
      updates.status = status;
    }

    if (nextReviewDate !== undefined) {
      const date = new Date(nextReviewDate);
      if (Number.isNaN(date.getTime())) {
        return res.status(400).json({ success: false, message: "nextReviewDate must be a valid date" });
      }
      updates.nextReviewDate = date;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: "No fields to update" });
    }

    const card = await Flashcard.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!card) {
      return res.status(404).json({ success: false, message: "Flashcard not found" });
    }

    res.status(200).json({
      success: true,
      message: "Flashcard updated successfully",
      data: {
        id: card._id.toString(),
        deck: card.subject,
        question: card.question,
        answer: card.answer,
        interval: card.interval,
        easeFactor: card.easeFactor,
        status: card.status,
        nextReviewDate: card.nextReviewDate
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Delete a flashcard
 * @route   DELETE /api/v1/flashcards/:id
 */
export const deleteFlashcard = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid flashcard ID" });
    }
    const deleted = await Flashcard.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Flashcard not found" });
    }
    res.status(200).json({ success: true, message: "Flashcard deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Generate a structured study plan using AI with distributed timeline
 * @route   POST /api/v1/ai/study-plan/generate
 */
export const generateStudyPlan = async (req, res) => {
  try {
    const { targetDate, intensity, commitment, documentIds, documentNames } = req.body;
    if (!targetDate || typeof targetDate !== 'string') {
      return res.status(400).json({ success: false, message: "Please provide a valid targetDate." });
    }

    // Resolve the student's selected library documents and build a material list
    // so the generated plan actually covers the courses they attached.
    const validIds = (Array.isArray(documentIds) ? documentIds : [])
      .filter((id) => mongoose.Types.ObjectId.isValid(id));
    const ownedDocs = validIds.length
      ? await Document.find({ _id: { $in: validIds }, userId: req.user.id }).select('name')
      : [];
    const providedNames = (Array.isArray(documentNames) ? documentNames : [])
      .filter((name) => typeof name === 'string')
      .map((name) => name.trim().slice(0, 120))
      .filter(Boolean);
    const materialNames = [...new Set([
      ...ownedDocs.map((doc) => doc.name),
      ...providedNames
    ])].slice(0, 10);
    const materialsLine = materialNames.length
      ? `Study materials to cover: ${materialNames.join(', ')}.`
      : '';

    const startDateStr = new Date().toISOString().split('T')[0];

    const prompt = `
      Act as an expert academic planner. Create a structured study plan based on:
      Start Date: ${startDateStr}
      Target Exam Date: ${targetDate}
      Intensity: ${intensity || 'Moderate'}
      Daily Commitment: ${commitment || '3 - 4 Hours'}.
      ${materialsLine}
      
      CRITICAL INSTRUCTION:
      You MUST distribute the tasks across the timeline between ${startDateStr} and ${targetDate}.
      DO NOT assign every task to the final target date (${targetDate})! Spread them evenly across days and weeks.
      Each task must have a distinct, realistic "dueDate" (in YYYY-MM-DD format) chronologically leading up to ${targetDate}.

      Output a valid JSON object with a key named "tasks" containing an array of task objects.
      Each item in the array must strictly match this format:
      {
        "id": 1,
        "title": "string",
        "description": "string",
        "status": "to-do",
        "priority": "medium",
        "dueDate": "YYYY-MM-DD",
        "type": "task",
        "target": "A"
      }
    `;

    let rawContent = await callGemini({
      systemInstruction: "You are a helpful assistant that outputs only valid JSON.",
      prompt,
      jsonMode: true,
      temperature: 0.5
    });

    if (!rawContent) {
      const apiKey = process.env.GROQ_API_KEY;
      const modelUrl = "https://api.groq.com/openai/v1/chat/completions";
      const response = await axios.post(
        modelUrl,
        {
          model: "openai/gpt-oss-20b",
          messages: [
            { role: "system", content: "You are a helpful assistant that outputs only valid JSON." },
            { role: "user", content: prompt }
          ],
          response_format: { type: "json_object" },
          temperature: 0.5
        },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json"
          }
        }
      );
      rawContent = response.data.choices[0].message.content;
    }

    const parsedData = JSON.parse(rawContent);
    const tasks = parsedData.tasks || parsedData.plan || [];

    // Calculate spread interval
    const startDate = new Date();
    const endDate = new Date(targetDate);
    const totalDiffMs = endDate.getTime() - startDate.getTime();
    const totalDays = Math.max(1, Math.round(totalDiffMs / (1000 * 60 * 60 * 24)));
    const taskCount = Math.max(1, tasks.length);
    const intervalDays = Math.max(1, Math.floor(totalDays / (taskCount + 1)));

    // Map and guarantee distributed due dates across timeline
    const targetDateFormatted = targetDate.includes('T') ? targetDate.split('T')[0] : targetDate;
    const allSameDate = tasks.length > 1 && tasks.every(t => (t.dueDate || '').startsWith(targetDateFormatted));

    const formattedTasks = tasks.map((task, idx) => {
      let finalDueDate = task.dueDate;

      if (!finalDueDate || allSameDate) {
        const stepDate = new Date(startDate);
        const addedDays = Math.min(totalDays - 1, (idx + 1) * intervalDays);
        stepDate.setDate(stepDate.getDate() + addedDays);
        finalDueDate = stepDate.toISOString().split('T')[0];
      }

      return {
        id: task.id || Date.now() + idx,
        title: task.title || "Study Session",
        description: task.description || "",
        status: task.status || "to-do",
        priority: task.priority || "medium",
        dueDate: finalDueDate,
        type: task.type || "task",
        target: task.target || ""
      };
    });

    res.status(200).json(formattedTasks);
  } catch (error) {
    console.error("Groq API Error Details (Study Plan):", error.response?.data || error.message);
    res.status(500).json({ 
      success: false, 
      message: error.response?.data?.error?.message || error.message 
    });
  }
};

/**
 * @desc    Send a message to AI / Summarize / Quiz using Gemini AI (with Groq fallback)
 * @route   POST /api/v1/ai/chat
 */
export const handleAIChat = async (req, res) => {
  try {
    const { sessionId, messages, intent, attachment } = req.body;

    if (!messages || messages.length === 0) {
      return res.status(400).json({ success: false, message: "Messages are required." });
    }

    const latestUserMsg = messages[messages.length - 1];
    const firstUserMsg = messages.find((m) => m.role === "user") || latestUserMsg;

    let session;
    if (sessionId && mongoose.Types.ObjectId.isValid(sessionId)) {
      session = await ChatSession.findOne({ _id: sessionId, user: req.user._id });
    }

    if (!session) {
      session = new ChatSession({
        user: req.user._id,
        title: (firstUserMsg?.content || attachment?.name || "Conversation").substring(0, 30) + "...",
        messages: []
      });
    }

    const savedUserMsg = attachment?.name && !String(latestUserMsg.content || "").includes(attachment.name)
      ? { role: "user", content: `${latestUserMsg.content} 📄 [Attached: ${attachment.name}]` }
      : latestUserMsg;
    session.messages.push(savedUserMsg);

    // Prepare system instruction based on OpenAPI intent
    let systemInstruction = "You are an intelligent campus academic assistant. Format responses clearly using clean Markdown headings, bullet points, and well-structured GitHub Markdown tables when presenting comparisons or lists. Write complexity or math expressions cleanly (e.g., `O(n log n)`, `O(n^2)`) rather than raw LaTeX backslashes.";
    if (intent === "summary") {
      systemInstruction = "You are an academic summarizer. Provide concise, clear summaries with Markdown headings and bullet points.";
    } else if (intent === "quiz") {
      systemInstruction = "You are an exam tutor. Generate multiple choice or short questions to test understanding using clean Markdown formatting.";
    }

    let replyContent = await callGemini({
      systemInstruction,
      messages,
      attachment,
      temperature: 0.7
    });

    if (!replyContent) {
      // Fallback to Groq API if Gemini key is not set
      const apiKey = process.env.GROQ_API_KEY;
      const modelUrl = "https://api.groq.com/openai/v1/chat/completions";

      const aiMessages = [
        { role: "system", content: systemInstruction },
        ...messages.map(m => ({ role: m.role, content: m.content }))
      ];

      const response = await axios.post(
        modelUrl,
        {
          model: "openai/gpt-oss-20b",
          messages: aiMessages,
          temperature: 0.7,
        },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
        }
      );

      replyContent = response.data.choices[0].message.content;
    }

    const assistantMsg = {
      role: "assistant",
      content: replyContent
    };

    session.messages.push(assistantMsg);
    await session.save();

    res.status(200).json({
      sessionId: session._id,
      reply: assistantMsg
    });
  } catch (error) {
    console.error("AI Chat Error:", error.response?.data || error.message);
    res.status(500).json({ 
      success: false, 
      message: error.response?.data?.error?.message || error.message 
    });
  }
};

/**
 * @desc    Get all chat sessions for user
 * @route   GET /api/v1/ai/sessions
 */
export const getChatSessions = async (req, res) => {
  try {
    const sessions = await ChatSession.find({ user: req.user._id })
      .select("title createdAt updatedAt")
      .sort({ updatedAt: -1 });

    const formatted = sessions.map(s => ({
      id: s._id,
      title: s.title,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt
    }));

    res.status(200).json(formatted);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Create new chat session manually
 * @route   POST /api/v1/ai/sessions
 */
export const createChatSession = async (req, res) => {
  try {
    const { title } = req.body;
    const session = await ChatSession.create({
      user: req.user._id,
      title: title || "New Conversation",
      messages: []
    });

    res.status(201).json({
      id: session._id,
      title: session.title,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get chat session details & messages
 * @route   GET /api/v1/ai/sessions/:id
 */
export const getChatSessionById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: "Session not found" });
    }
    const session = await ChatSession.findOne({ _id: req.params.id, user: req.user._id });
    if (!session) {
      return res.status(404).json({ success: false, message: "Session not found" });
    }

    res.status(200).json({
      id: session._id,
      title: session.title,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
      messages: session.messages
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Delete a chat session
 * @route   DELETE /api/v1/ai/sessions/:id
 */
export const deleteChatSession = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: "Session not found" });
    }
    const session = await ChatSession.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!session) {
      return res.status(404).json({ success: false, message: "Session not found" });
    }

    res.status(200).json({ success: true, message: "Session deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};