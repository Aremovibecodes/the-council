"use client";

import React, { useState, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Float, Text, MeshDistortMaterial, Grid } from "@react-three/drei";
import * as THREE from "three";
import { motion, AnimatePresence } from "motion/react";
import { Terminal, Gavel, ChevronRight, Cpu, Activity } from "lucide-react";

const AGENTS = [
  { id: "grok", name: "GROK", role: "Researcher", color: "#60a5fa" },
  { id: "chatgpt", name: "CHATGPT", role: "Product", color: "#4ade80" },
  { id: "deepseek", name: "DEEPSEEK", role: "Dev", color: "#c084fc" },
  { id: "claude", name: "CLAUDE", role: "Pessimist", color: "#fb923c" },
  { id: "llama", name: "LLAMA 3", role: "Human", color: "#eab308" },
];

// --- 3D Components ---
function AgentAvatar({ agent, position, isActive }: any) {
  const meshRef = useRef<THREE.Mesh>(null!);
  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    meshRef.current.position.y = Math.sin(t * 2 + position[0]) * 0.1;
    meshRef.current.rotation.y = t * (isActive ? 3 : 0.5);
  });
  return (
    <group position={position}>
      <Float speed={2} rotationIntensity={0.5} floatIntensity={0.5}>
        <mesh ref={meshRef}>
          <octahedronGeometry args={[0.5, 0]} />
          <meshStandardMaterial
            color={agent.color}
            emissive={agent.color}
            emissiveIntensity={isActive ? 2 : 0.2}
            wireframe={true}
          />
        </mesh>
      </Float>
      <Text position={[0, -1, 0]} fontSize={0.2} color={isActive ? agent.color : "#666"} anchorX="center">
        {agent.name}
      </Text>
    </group>
  );
}

function RoundTable({ isProcessing }: { isProcessing: boolean }) {
  return (
    <group position={[0, -1, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.5, 4, 64]} />
        <meshStandardMaterial color="#0B0E14" emissive="#60a5fa" emissiveIntensity={0.1} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.95, 4, 64]} />
        <meshBasicMaterial color="#60a5fa" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <sphereGeometry args={[0.4, 32, 32]} />
        <MeshDistortMaterial color="#60a5fa" emissive="#60a5fa" emissiveIntensity={isProcessing ? 2 : 0.5} distort={isProcessing ? 0.8 : 0.1} speed={isProcessing ? 5 : 1} />
      </mesh>
    </group>
  );
}

function Scene({ isProcessing, activeAgent }: { isProcessing: boolean, activeAgent: number | null }) {
  return (
    <>
      <ambientLight intensity={0.2} />
      <pointLight position={[0, 5, 0]} intensity={1} color="#60a5fa" />
      <Grid position={[0, -1.5, 0]} args={[20, 20]} cellSize={0.5} cellColor="#1e293b" sectionSize={2} sectionColor="#3b82f6" fadeDistance={30} />
      <RoundTable isProcessing={isProcessing} />
      {AGENTS.map((agent, i) => {
        const angle = (i / AGENTS.length) * Math.PI * 2;
        return (
          <AgentAvatar
            key={agent.id}
            agent={agent}
            position={[Math.sin(angle) * 3, 0, Math.cos(angle) * 3]}
            isActive={activeAgent === i}
          />
        );
      })}
      <OrbitControls enableZoom={false} enablePan={false} maxPolarAngle={Math.PI / 2.2} autoRotate autoRotateSpeed={0.3} />
    </>
  );
}

// --- Main UI Component ---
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
      if (!res.ok) throw new Error(data.error || "Failed to connect");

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
    } catch (error: any) {
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', backgroundColor: '#0B0E14', overflow: 'hidden', fontFamily: 'monospace', color: '#fff' }}>
      
      {/* 3D Canvas Background */}
      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 0 }}>
        <Canvas camera={{ position: [0, 6, 9], fov: 50 }}>
          <Scene isProcessing={isProcessing} activeAgent={activeAgent} />
        </Canvas>
      </div>

      {/* UI Overlay - Grid Layout */}
      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 10, display: 'grid', gridTemplateRows: 'auto 1fr auto', padding: '24px', gap: '24px', pointerEvents: 'none' }}>
        
        {/* Header */}
        <motion.header 
          initial={{ y: -50, opacity: 0 }} 
          animate={{ y: 0, opacity: 1 }} 
          transition={{ type: "spring", stiffness: 100 }}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 24px', pointerEvents: 'auto' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#60a5fa', fontSize: '12px', fontWeight: 'bold', letterSpacing: '2px' }}>
            <Activity size={16} /> THE COUNCIL // ROUNDTABLE
          </div>
          <div style={{ color: isProcessing ? '#eab308' : '#6b7280', fontSize: '12px', fontWeight: 'bold', letterSpacing: '2px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <motion.div animate={{ opacity: isProcessing ? [1, 0.5, 1] : 1 }} transition={{ repeat: Infinity, duration: 1.5 }} style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: isProcessing ? '#eab308' : '#6b7280' }} />
            {isProcessing ? "DELIBERATION IN PROGRESS" : "AWAITING PROPOSAL"}
          </div>
        </motion.header>

        {/* Main Content Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '350px 1fr 400px', gap: '24px', overflow: 'hidden' }}>
          
          {/* Left Column: Logs */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto', pointerEvents: 'auto', paddingRight: '8px' }}>
            <AnimatePresence>
              {logs.map((log, i) => (
                <motion.div 
                  key={i}
                  initial={{ x: -50, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: -50, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 120, damping: 15 }}
                  style={{ backgroundColor: 'rgba(17, 24, 39, 0.7)', backdropFilter: 'blur(10px)', borderLeft: `3px solid ${log.color}`, padding: '16px', borderRadius: '0 8px 8px 0' }}
                >
                  <span style={{ fontSize: '10px', fontWeight: 'bold', letterSpacing: '1px', color: log.color }}>{log.name}</span>
                  <p style={{ fontSize: '13px', color: '#d1d5db', marginTop: '8px', lineHeight: 1.6 }}>{log.text}</p>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* Center Column: Empty for 3D Scene */}
          <div />

          {/* Right Column: Verdict */}
          <div style={{ pointerEvents: 'auto' }}>
            <AnimatePresence>
              {verdict && (
                <motion.div 
                  initial={{ x: 50, opacity: 0, scale: 0.9 }}
                  animate={{ x: 0, opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 100, damping: 20 }}
                  style={{ backgroundColor: 'rgba(17, 24, 39, 0.8)', backdropFilter: 'blur(20px)', border: '1px solid rgba(234, 179, 8, 0.4)', borderRadius: '16px', padding: '24px', boxShadow: '0 0 40px rgba(234,179,8,0.1)' }}
                >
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
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Bottom Input Area */}
        <motion.div 
          initial={{ y: 50, opacity: 0 }} 
          animate={{ y: 0, opacity: 1 }} 
          transition={{ type: "spring", stiffness: 100 }}
          style={{ pointerEvents: 'auto', display: 'flex', justifyContent: 'center' }}
        >
          <form onSubmit={handleSubmit} style={{ width: '100%', maxWidth: '700px', display: 'flex', alignItems: 'center', backgroundColor: 'rgba(17, 24, 39, 0.8)', backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', padding: '8px 16px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}>
            <Terminal size={18} color="#6b7280" style={{ marginRight: '12px' }} />
            <input
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="Enter proposal for the Council..."
              disabled={isProcessing}
              style={{ flex: 1, backgroundColor: 'transparent', border: 'none', outline: 'none', color: '#fff', fontSize: '15px', padding: '8px 0' }}
            />
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              type="submit"
              disabled={isProcessing || !idea}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 20px', backgroundColor: isProcessing ? '#374151' : '#2563eb', color: '#fff', fontSize: '12px', fontWeight: 'bold', borderRadius: '8px', border: 'none', cursor: isProcessing ? 'not-allowed' : 'pointer', opacity: isProcessing || !idea ? 0.5 : 1 }}
            >
              {isProcessing ? "WAIT" : "INITIATE"} <ChevronRight size={16} />
            </motion.button>
          </form>
        </motion.div>
      </div>
    </div>
  );
}