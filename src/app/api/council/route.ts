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

    // Removed "You are [Name]" to stop the AI from saying "As ChatGPT..."
    const agents = [
      { name: "GROK", role: "Researcher", color: "#60a5fa", prompt: `Analyze this idea from a market research perspective: "${idea}". Provide a 2-sentence factual analysis. Do not include any intro text.` },
      { name: "CHATGPT", role: "Product", color: "#4ade80", prompt: `Analyze this idea from a product management perspective: "${idea}". Provide a 2-sentence assessment of viability. Do not include any intro text.` },
      { name: "DEEPSEEK", role: "Dev", color: "#c084fc", prompt: `Analyze this idea from a technical architecture perspective: "${idea}". Provide a 2-sentence assessment of feasibility. Do not include any intro text.` },
      { name: "CLAUDE", role: "Pessimist", color: "#fb923c", prompt: `Analyze this idea from a harsh, pessimistic perspective: "${idea}". Provide a 2-sentence critique of why it will fail. Do not include any intro text.` },
      { name: "LLAMA 3", role: "Human", color: "#eab308", prompt: `Analyze this idea from a general user perspective: "${idea}". Provide a 2-sentence assessment of how a real user would react. Do not include any intro text.` }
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
            // REMOVED maxOutputTokens so the "thinking" model has infinite room to finish
            generationConfig: { temperature: 0.7 } 
          })
        });

        const data = await res.json();
        
        // Log why it stopped generating (useful for debugging)
        const finishReason = data.candidates?.[0]?.finishReason;
        if (finishReason && finishReason !== "STOP") {
          console.warn(`[${agent.name} stopped early. Reason: ${finishReason}]`);
        }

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
      Synthesize this debate into a final verdict for the idea: "${idea}"
      
      Debate:
      ${responses.map(r => `${r.name}: ${r.text}`).join('\n')}
      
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
          generationConfig: { responseMimeType: "application/json" }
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