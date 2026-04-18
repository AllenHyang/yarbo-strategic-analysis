/**
 * Tests for /api/analyze route validation logic.
 * Run with: npx jest (requires jest to be installed)
 */

const mockCreate = jest.fn();
jest.mock("@anthropic-ai/sdk", () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    messages: { create: mockCreate },
  })),
}));

import { POST } from "../app/api/analyze/route";
import { NextRequest } from "next/server";

function makeReq(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/analyze", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

describe("POST /api/analyze", () => {
  beforeEach(() => mockCreate.mockReset());

  it("returns 400 when query is missing", async () => {
    const res = await POST(makeReq({}));
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toMatch(/required/i);
  });

  it("returns 400 when query is empty string", async () => {
    const res = await POST(makeReq({ query: "   " }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when query exceeds 2000 chars", async () => {
    const res = await POST(makeReq({ query: "x".repeat(2001) }));
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toMatch(/too long/i);
  });

  it("returns report on success", async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: "text", text: "## Executive Summary\nTest report" }],
      usage: { input_tokens: 100, output_tokens: 50 },
    });
    const res = await POST(makeReq({ query: "Analyze the competitive landscape" }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.report).toContain("Executive Summary");
    expect(data.usage).toBeDefined();
  });

  it("passes company context when provided", async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: "text", text: "## Executive Summary\nWith context" }],
      usage: { input_tokens: 120, output_tokens: 60 },
    });
    await POST(makeReq({ query: "What to prioritize?", context: "Yarbo focuses on outdoor robotics" }));
    const callArgs = mockCreate.mock.calls[0][0];
    const userMessage = callArgs.messages[0].content as string;
    expect(userMessage).toContain("Company context:");
    expect(userMessage).toContain("Yarbo focuses on outdoor robotics");
  });

  it("returns 500 when Anthropic SDK throws", async () => {
    mockCreate.mockRejectedValue(new Error("API rate limit exceeded"));
    const res = await POST(makeReq({ query: "Test query" }));
    expect(res.status).toBe(500);
    const data = await res.json();
    expect(data.error).toContain("rate limit");
  });
});
