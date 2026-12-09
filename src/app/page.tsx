"use client";

import React, { useState, Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Float, useTexture, Billboard } from "@react-three/drei";
import * as THREE from "three"; // <-- ADDED THIS
import { Terminal, Gavel, ChevronRight, Hexagon } from "lucide-react";
import VortexBackground from "@/components/VortexBackground";

// Using official SimpleIcons CDNs for the logos (white versions)
const AGENTS = [
  { id: "grok", name: "GROK", role: "Researcher", color: "#60a5fa", logoUrl: "https://cdn.simpleicons.org/x/ffffff" },
  { id: "chatgpt", name: "CHATGPT", role: "Product", color: "#4ade80", logoUrl: "https://cdn.simpleicons.org/openai/ffffff" },
  { id: "deepseek", name: "DEEPSEEK", role: "Dev", color: "#c084fc", logoUrl: "https://cdn.simpleicons.org/robotframework/ffffff" },
  { id: "claude", name: "CLAUDE", role: "Pessimist", color: "#fb923c", logoUrl: "https://cdn.simpleicons.org/anthropic/ffffff" },
  { id: "llama", name: "LLAMA 3", role: "Human", color: "#eab308", logoUrl: "https://cdn.simpleicons.org/meta/ffffff" },
];

function AgentNode({ agent, position, isActive }: any) {
  // Load the logo as a texture, and force TS to treat it as a single texture
  const texture = useTexture(agent.logoUrl) as THREE.Texture;

  return (
    <Float speed={2} rotationIntensity={0.5} floatIntensity={1}>
      <Billboard position={position}>
        <mesh>
          {/* The 3D plane that holds the logo */}
          <planeGeometry args={[1.5, 1.5]} />
          <meshStandardMaterial 
            map={texture} 
            transparent={true} 
            emissive={agent.color}
            emissiveIntensity={isActive ? 1.5 : 0.2}
            color={isActive ? "#ffffff" : "#888888"}
            depthWrite={false}
          />
        </mesh>
        {/* A glowing aura behind the logo when active */}
        {isActive && (
          <mesh position={[0, 0, -0.1]}>
            <circleGeometry args={[1.2, 32]} />
            <meshBasicMaterial color={agent.color} transparent opacity={0.3} />
          </mesh>
        )}
      </Billboard>
    </Float>
  );
}

function Scene({ activeAgent }: { activeAgent: number | null }) {
  const radius = 3.5; // Spread them out a bit
  
  return (
    <>
      <ambientLight intensity={1.5} />
      <Suspense fallback={null}>
        {AGENTS.map((agent, i) => {
          const angle = (i / AGENTS.length) * Math.PI * 2;
          return (
            <AgentNode
              key={agent.id}
              agent={agent}
              position={[Math.sin(angle) * radius, 0, Math.cos(angle) * radius]}
              isActive={activeAgent === i}
            />
          );
        })}
      </Suspense>
    </>
  );
}

export default function App() {
  const [idea, setIdea] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeAgent, setActiveAgent] = useState<number | null>(null);
  const [logs, setLogs] = useState<{ name: string, text: string, color: string }[]>([]);
  const [verdict, setVerdict] = useState<any>(null);

  const delay = (ms: number) => new Promise((res) => setTimeout(res, ms));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idea) return;
    
    setIsProcessing(true);
    setVerdict(null);
    setLogs([]);

    try {
      const res = await fetch("/api/council", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      for (let i = 0; i < data.responses.length; i++) {
        setActiveAgent(i);
        setLogs(prev => [...prev, { 
          name: data.responses[i].name, 
          text: data.responses[i].text, 
          color: data.responses[i].color 
        }]);
        await delay(1500);
      }
      setActiveAgent(null);
      setVerdict(data.verdict);
    } catch (error) {
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', backgroundColor: '#04060f', overflow: 'hidden', fontFamily: 'monospace', color: '#fff' }}>
      
      {/* 1. The Vortex Background */}
      <VortexBackground />

      {/* 2. The 3D Logos (Middle Layer) */}
      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 5, pointerEvents: 'none' }}>
        <Canvas camera={{ position: [0, 0, 8], fov: 50 }}>
          <Scene activeAgent={activeAgent} />
        </Canvas>
      </div>

      {/* 3. The UI Overlay (Top Layer) */}
      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 10, display: 'flex', flexDirection: 'column', pointerEvents: 'none' }}>
        
        {/* Header */}
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid rgba(255,255,255,0.05)', backgroundColor: 'rgba(4, 6, 15, 0.4)', backdropFilter: 'blur(8px)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
             <Hexagon size={20} color="#60a5fa" />
             <span style={{ color: '#60a5fa', fontSize: '14px', fontWeight: 'bold', letterSpacing: '4px' }}>THE COUNCIL</span>
          </div>
          <div style={{ color: isProcessing ? '#eab308' : '#6b7280', fontSize: '12px', fontWeight: 'bold', letterSpacing: '2px' }}>
            {isProcessing ? "DELIBERATION IN PROGRESS" : "AWAITING PROPOSAL"}
          </div>
        </header>

        {/* Main Grid Layout */}
        <div style={{ flex: 1, display: 'flex', padding: '24px', gap: '24px', overflow: 'hidden' }}>
          
          {/* Left Column: Logs */}
          <div style={{ width: '320px', display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto', pointerEvents: 'auto' }}>
            {logs.filter((log) => !log.text.includes("[SYSTEM]")).map((log, i) => (
              <div key={i} style={{ backgroundColor: 'rgba(10, 19, 38, 0.6)', backdropFilter: 'blur(12px)', borderLeft: `3px solid ${log.color}`, padding: '16px', borderRadius: '0 8px 8px 0', borderTop: '1px solid rgba(255,255,255,0.05)', borderRight: '1px solid rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                <span style={{ fontSize: '10px', fontWeight: 'bold', letterSpacing: '1px', color: log.color }}>{log.name}</span>
                <p style={{ fontSize: '12px', color: '#d1d5db', marginTop: '8px', lineHeight: 1.6, wordBreak: 'break-word' }}>{log.text}</p>
              </div>
            ))}
          </div>

          {/* Center Column: Empty to show the 3D logos and Vortex */}
          <div style={{ flex: 1, pointerEvents: 'none' }}></div>

          {/* Right Column: Verdict */}
          <div style={{ width: '380px', pointerEvents: 'auto' }}>
            {verdict && (
              <div style={{ backgroundColor: 'rgba(10, 19, 38, 0.7)', backdropFilter: 'blur(16px)', border: '1px solid rgba(234, 179, 8, 0.4)', borderRadius: '12px', padding: '24px', boxShadow: '0 0 40px rgba(234,179,8,0.1)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '16px', marginBottom: '16px' }}>
                  <Gavel size={18} color="#eab308" />
                  <span style={{ color: '#eab308', fontWeight: 'bold', letterSpacing: '2px', fontSize: '14px' }}>VERDICT: {verdict.verdict}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div>
                    <span style={{ fontSize: '10px', color: '#9ca3af', letterSpacing: '1px', display: 'block', marginBottom: '4px' }}>REASON</span>
                    <p style={{ fontSize: '14px', color: '#f3f4f6', lineHeight: 1.6 }}>{verdict.reason}</p>
                  </div>
                  <div>
                    <span style={{ fontSize: '10px', color: '#9ca3af', letterSpacing: '1px', display: 'block', marginBottom: '4px' }}>GUIDE</span>
                    <p style={{ fontSize: '14px', color: '#f3f4f6', lineHeight: 1.6 }}>{verdict.guide}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Input Area */}
        <div style={{ padding: '24px', pointerEvents: 'auto', backgroundColor: 'rgba(4, 6, 15, 0.5)', backdropFilter: 'blur(8px)', borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'center' }}>
          <form onSubmit={handleSubmit} style={{ width: '100%', maxWidth: '600px', display: 'flex', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '12px', padding: '8px 16px' }}>
            <Terminal size={18} color="#6b7280" style={{ marginRight: '12px' }} />
            <input
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="Enter proposal for the Council..."
              disabled={isProcessing}
              style={{ flex: 1, backgroundColor: 'transparent', border: 'none', outline: 'none', color: '#fff', fontSize: '14px' }}
            />
            <button
              type="submit"
              disabled={isProcessing || !idea}
              style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '8px 16px', backgroundColor: isProcessing ? '#374151' : '#2563eb', color: '#fff', fontSize: '12px', fontWeight: 'bold', borderRadius: '6px', border: 'none', cursor: isProcessing ? 'not-allowed' : 'pointer', opacity: isProcessing || !idea ? 0.5 : 1 }}
            >
              {isProcessing ? "WAIT" : "INITIATE"} <ChevronRight size={14} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}