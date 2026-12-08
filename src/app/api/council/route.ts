import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { idea } = await req.json();

    if (!idea) return NextResponse.json({ error: "Idea is required" }, { status: 400 });
    if (!process.env.GEMINI_API_KEY) {
        console.error("CRITICAL: Gemini API Key is missing from .env.local");
        return NextResponse.json({ error: "Gemini API Key missing" }, { status: 500 });
    }

    const MODEL = "gemini-3.5-flash-lite"; 
    const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${process.env.GEMINI_API_KEY}`;

    const agents = [
      { name: "GROK", role: "Researcher", color: "#60a5fa", prompt: `You are Grok, the Researcher. Analyze this idea: "${idea}". Provide a 2-sentence factual market analysis.` },
      { name: "CHATGPT", role: "Product", color: "#4ade80", prompt: `You are ChatGPT, the Product Manager. Analyze this idea: "${idea}". Provide a 2-sentence assessment of target market and viability.` },
      { name: "DEEPSEEK", role: "Dev", color: "#c084fc", prompt: `You are DeepSeek, the Co-founder. Analyze this idea: "${idea}". Provide a 2-sentence assessment of technical feasibility.` },
      { name: "CLAUDE", role: "Pessimist", color: "#fb923c", prompt: `You are Claude, the Pessimist. Analyze this idea: "${idea}". Provide a 2-sentence harsh critique of why this will fail.` },
      { name: "LLAMA 3", role: "Human", color: "#eab308", prompt: `You are Llama 3, the Human Thinker. Analyze this idea: "${idea}". Provide a 2-sentence assessment of how a real user would react.` }
    ];

    const fetchWithRetry = async (url: string, options: RequestInit, retries = 2) => {
      for (let i = 0; i < retries; i++) {
        try {
          const res = await fetch(url, options);
          if (res.ok) return res;
          
          const errText = await res.text();
          console.error(`[API ERROR - Attempt ${i + 1}]:`, errText);
          
        } catch (e: any) {
          console.error(`[NETWORK ERROR - Attempt ${i + 1}]:`, e.message);
        }
        if (i < retries - 1) await new Promise(r => setTimeout(r, 2000));
      }
      throw new Error("Max retries reached");
    };

    const responses = [];
    
    for (const agent of agents) {
      try {
        const res = await fetchWithRetry(API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: agent.prompt }] }],
            // THE FIX: Forces Gemini to allow up to 500 tokens so it doesn't get cut off
            generationConfig: { maxOutputTokens: 500 }
          })
        });

        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!text) throw new Error("No text returned");

        responses.push({ name: agent.name, role: agent.role, color: agent.color, text: text.trim() });
        
        // 3 SECOND DELAY to prevent rate limits
        await new Promise(resolve => setTimeout(resolve, 3000)); 

      } catch (error: any) {
        responses.push({ 
          name: agent.name, 
          role: agent.role, 
          color: agent.color, 
          text: "[SYSTEM] Agent disconnected. Final synthesis will proceed with available data." 
        });
      }
    }

    // Wait 3 seconds before synthesis
    await new Promise(resolve => setTimeout(resolve, 3000));

    const synthesisPrompt = `
      You are the Head of the Council. Synthesize this debate into a final verdict.
      Idea: "${idea}"
      Debate: ${responses.map(r => `${r.name}: ${r.text}`).join('\n')}
      
      Respond in strict JSON format exactly like this:
      {
        "verdict": "BUILD" | "KILL" | "CHANGE",
        "reason": "2-sentence explanation.",
        "guide": "2-sentence next step.",
        "confidence": "Low" | "Medium" | "High"
      }
    `;

    let finalVerdict = {
      verdict: "CHANGE",
      reason: "The Council reached a conclusion but the final summary node timed out.",
      guide: "Review the individual agent logs above to form your conclusion.",
      confidence: "Low"
    };

    try {
      const finalRes = await fetchWithRetry(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: synthesisPrompt }] }],
          // THE FIX: Applies here too for the final JSON output
          generationConfig: { 
            responseMimeType: "application/json",
            maxOutputTokens: 500
          }
        })
      });

      const finalData = await finalRes.json();
      let rawContent = finalData.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed.verdict && parsed.reason && parsed.guide) {
          finalVerdict = parsed;
        }
      }
    } catch (e: any) {
      console.error("Synthesis Failed:", e.message);
    }

    return NextResponse.json({ responses, verdict: finalVerdict });

  } catch (error: any) {
    console.error("Critical Backend Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}