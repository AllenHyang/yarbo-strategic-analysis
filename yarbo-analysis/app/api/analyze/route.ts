import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const SYSTEM_PROMPT = `You are a strategic analysis assistant for Yarbo, a robotics company.
Given a user's strategic question, produce a structured analysis report in markdown.

Your response MUST follow this exact structure:

## Executive Summary
[3-5 sentences capturing the core strategic insight]

## Key Findings
- [Finding 1 with specific supporting detail]
- [Finding 2 with specific supporting detail]
- [Finding 3 with specific supporting detail]
- [Add more as needed, minimum 3]

## Strategic Recommendations
1. [Actionable recommendation with rationale]
2. [Actionable recommendation with rationale]
3. [Actionable recommendation with rationale]

## Non-Obvious Risks
- [Risk 1: subtle or underappreciated threat]
- [Risk 2: subtle or underappreciated threat]
- [Risk 3: subtle or underappreciated threat]

Be specific, data-aware, and actionable. Avoid generic advice.
If context about Yarbo is provided, tailor findings to the company's situation.`;

export async function POST(req: NextRequest) {
  try {
    const { query, context } = await req.json();

    if (!query || typeof query !== "string" || query.trim().length === 0) {
      return NextResponse.json({ error: "Query is required" }, { status: 400 });
    }

    if (query.length > 2000) {
      return NextResponse.json({ error: "Query too long (max 2000 chars)" }, { status: 400 });
    }

    const userMessage = context
      ? `Company context: ${context}\n\nAnalysis question: ${query}`
      : `Analysis question: ${query}`;

    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1500,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userMessage }],
    });

    const content = response.content[0];
    if (content.type !== "text") {
      return NextResponse.json({ error: "Unexpected response type" }, { status: 500 });
    }

    return NextResponse.json({
      report: content.text,
      usage: response.usage,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
