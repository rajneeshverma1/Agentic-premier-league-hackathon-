"use client";

import React, { useEffect, useState } from "react";

export default function ScoutingReportPage() {
  const [data, setData] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendStatus, setSendStatus] = useState<{ success?: boolean; message?: string; previewUrl?: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setIsSending(true);
    setSendStatus(null);

    try {
      const response = await fetch("/api/send-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          playerName: data.playerName,
          location: data.location,
          discipline: data.discipline,
          hand: data.hand,
          calculatedBiometrics: data.calculatedBiometrics,
          engineAnalysis: data.engineAnalysis,
          agentOutput: data.agentOutput,
          numbersOnlyOutput: data.numbersOnlyOutput,
          capturedFrameUrl: data.capturedFrameUrl,
          analysisTimestamp: data.analysisTimestamp
        })
      });

      const resData = await response.json();

      if (response.ok && resData.success) {
        setSendStatus({
          success: true,
          message: "Report sent successfully!",
          previewUrl: resData.previewUrl
        });
      } else {
        setSendStatus({
          success: false,
          message: resData.message || "Failed to send report. Please check SMTP config."
        });
      }
    } catch (err: any) {
      console.error(err);
      setSendStatus({
        success: false,
        message: "An unexpected error occurred while sending the email."
      });
    } finally {
      setIsSending(false);
    }
  };

  /**
   * Detects the #print hash indicator on load and automatically
   * prompts the native print/save-to-PDF prompt.
   */
  useEffect(() => {
    // Read the report data from session storage (passed from main dashboard)
    const storedData = sessionStorage.getItem("pitchVisionReportData");
    if (storedData) {
      try {
        setData(JSON.parse(storedData));
      } catch (e) {
        console.error("Failed to parse report data", e);
      }
    }
  }, []);

  /**
   * Detects the #print hash indicator on load and automatically
   * prompts the native print/save-to-PDF prompt.
   */
  useEffect(() => {
    if (data && typeof window !== "undefined" && window.location.hash === "#print") {
      const t = setTimeout(() => {
        window.print();
      }, 600);
      return () => clearTimeout(t);
    }
  }, [data]);

  if (!data) {
    return (
      <div className="flex h-screen items-center justify-center bg-black text-white font-sans">
        <p className="text-xs font-bold tracking-widest uppercase animate-pulse">Loading Report Data...</p>
      </div>
    );
  }

  const {
    playerName,
    location,
    discipline,
    hand,
    calculatedBiometrics,
    engineAnalysis,
    agentOutput,
    numbersOnlyOutput,
    capturedFrameUrl,
    analysisTimestamp,
    isImage
  } = data;

  // Determine standard values based on discipline
  const getStandardValues = () => {
    if (discipline === "Fast Bowling") {
      return [
        { name: "Bowling Arm Elbow Flexion", actual: calculatedBiometrics?.bowling_arm_elbow_angle, standard: "< 15° (ICC Limit)" },
        { name: "Front Knee Bracing Angle", actual: calculatedBiometrics?.front_knee_bracing_angle, standard: "160° - 180°" },
        { name: "Torso Lateral Flexion", actual: calculatedBiometrics?.torso_lateral_flexion_angle, standard: "20° - 30°" }
      ];
    } else {
      return [
        { name: "Leading Elbow Angle", actual: calculatedBiometrics?.leading_elbow_angle, standard: "65° - 100°" },
        { name: "Front Knee Stride Flex", actual: calculatedBiometrics?.front_knee_flex_angle, standard: "115° - 145°" },
        { name: "Head/Shoulder Alignment", actual: calculatedBiometrics?.head_alignment, standard: "< 0.15 deviation" }
      ];
    }
  };

  const metrics = getStandardValues();

  // Helper to color code grades
  const getGradeStyle = (grade: string) => {
    switch (grade) {
      case "A": return "bg-[#e8f5e9] text-[#2e7d32] border border-[#a5d6a7]";
      case "B": return "bg-[#fff8e1] text-[#f57f17] border border-[#ffe082]";
      case "C":
      default: return "bg-[#ffebee] text-[#c62828] border border-[#ef9a9a]";
    }
  };

  const finalGrade = agentOutput?.evaluation?.mechanical_grade || numbersOnlyOutput?.evaluation?.mechanical_grade || "C";

  return (
    <div className="report-wrapper bg-black min-h-screen py-8 print:py-0 print:bg-white flex flex-col items-center gap-6">
      {/* Global Print Styles */}
      <style dangerouslySetInnerHTML={{ __html: `
        @page {
          size: A4 portrait;
          margin: 0;
        }
        @media print {
          body {
            background-color: white !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .report-wrapper {
            background-color: white !important;
            padding: 0 !important;
          }
          .a4-page {
            box-shadow: none !important;
            margin: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
          }
        }
      `}} />

      {/* Top Control Panel (Hidden on print) */}
      <div className="w-[210mm] bg-[#050508] rounded-none shadow-none p-6 flex flex-col md:flex-row gap-4 justify-between items-center print:hidden border border-zinc-900 max-w-full">
        <div>
          <h2 className="text-sm font-bold tracking-widest text-white uppercase flex items-center gap-2 font-sans">
            🏏 PLAYVISION Dossier Controls
          </h2>
          <p className="text-xs text-zinc-500 mt-1">
            Print or securely dispatch this biomechanical evaluation report directly to coaches or scouts.
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Print Button */}
          <button 
            onClick={() => window.print()}
            className="flex items-center gap-2 bg-zinc-900 text-white border border-zinc-800 hover:bg-zinc-800 px-4 py-2.5 rounded-none text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            🖨️ Print Dossier
          </button>

          {/* Copy Link Button */}
          <button 
            type="button"
            onClick={() => {
              const url = window.location.href.split("#")[0];
              navigator.clipboard.writeText(url).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              });
            }}
            className="flex items-center gap-2 bg-zinc-900 text-white border border-zinc-800 hover:bg-zinc-800 px-4 py-2.5 rounded-none text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer min-w-[110px] justify-center"
          >
            {copied ? "✅ Copied!" : "🔗 Copy Link"}
          </button>

          {/* Email Dispatch Form */}
          <form onSubmit={handleSendEmail} className="flex items-center gap-2 flex-1 md:flex-initial min-w-[280px]">
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter coach or scout's email..."
              required
              className="bg-black border border-zinc-800 text-xs px-3 py-2.5 rounded-none flex-1 outline-none focus:border-white text-white transition-all"
            />
            <button 
              type="submit" 
              disabled={isSending}
              className="bg-white text-black hover:bg-zinc-200 disabled:bg-zinc-700 px-4 py-2.5 rounded-none text-xs font-black transition-all shadow-md active:scale-95 cursor-pointer shrink-0"
            >
              {isSending ? "Sending..." : "📧 Send"}
            </button>
          </form>
        </div>
      </div>

      {/* Success/Error Toast notification */}
      {sendStatus && (
        <div className={`w-[210mm] rounded-none px-5 py-4 border print:hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-2 shadow-md animate-fade-in max-w-full ${
          sendStatus.success 
            ? "bg-emerald-950/20 border-emerald-900 text-emerald-400" 
            : "bg-rose-950/20 border-rose-900 text-rose-400"
        }`}>
          <div className="text-xs font-semibold">
            {sendStatus.success ? "✅ " : "❌ "} {sendStatus.message}
          </div>
          {sendStatus.previewUrl && (
            <a 
              href={sendStatus.previewUrl} 
              target="_blank" 
              rel="noopener noreferrer"
              className="bg-emerald-500 text-black hover:bg-emerald-400 text-[10px] font-black px-3 py-1.5 rounded-none shadow transition-all uppercase tracking-widest shrink-0 cursor-pointer"
            >
              🔍 Click to Preview Email
            </a>
          )}
        </div>
      )}

      {/* A4 Container */}
      <div className="a4-page w-[210mm] min-h-[297mm] bg-white shadow-2xl p-[15mm] flex flex-col font-sans text-zinc-900 relative">

        {/* 1. Header Section */}
        <header className="border-b-[3px] border-[#FF6B00] pb-3 mb-4 flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-extrabold text-zinc-950 tracking-tight uppercase">Scouting Report</h1>
            <p className="text-xs font-bold text-[#FF6B00] mt-1 tracking-widest uppercase font-mono">PlayVision AI • Biomechanics</p>
          </div>
          <div className="text-right text-[10px] text-zinc-500 font-mono">
            <p>ID: PV-LKO-{Math.floor(1000 + Math.random() * 9000)}</p>
            <p>Date: {analysisTimestamp || new Date().toLocaleDateString()}</p>
            <p>Mode: {isImage ? "Static Image" : "Video Frame"}</p>
          </div>
        </header>

        {/* Player Info Block */}
        <section className="bg-zinc-50 rounded-none p-4 mb-4 border border-zinc-200 flex justify-between items-center">
          <div>
            <p className="text-[10px] uppercase font-bold text-[#FF6B00] tracking-wider mb-1 font-mono">Player Profile</p>
            <h2 className="text-xl font-black text-zinc-950">{playerName}</h2>
          </div>
          <div className="text-right">
            <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-xs">
              <span className="text-zinc-500 font-semibold text-left">Location:</span>
              <span className="font-bold text-zinc-950 text-right">{location}</span>
              <span className="text-zinc-500 font-semibold text-left">Discipline:</span>
              <span className="font-bold text-zinc-950 text-right">{discipline} ({hand}-hand)</span>
              <span className="text-zinc-500 font-semibold text-left">Bio Accuracy:</span>
              <span className="font-bold text-[#FF6B00] text-right">{engineAnalysis?.match_percentage ?? 80}%</span>
            </div>
          </div>
        </section>

        {/* 2. Numbers Block */}
        <section className="mb-4">
          <h3 className="text-sm font-bold text-zinc-900 uppercase tracking-wider mb-3 border-b border-zinc-250 pb-2">Biomechanical Telemetry</h3>
          <div className="overflow-hidden rounded-none border border-zinc-200">
            <table className="w-full text-sm text-left">
              <thead className="bg-zinc-50 text-xs uppercase text-zinc-500 font-bold border-b border-zinc-200">
                <tr>
                  <th className="px-4 py-3">Parameter</th>
                  <th className="px-4 py-3">Actual Value</th>
                  <th className="px-4 py-3">Standard Expected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {metrics.map((m, idx) => (
                  <tr key={idx} className="bg-white">
                    <td className="px-4 py-3 font-semibold text-zinc-650">{m.name}</td>
                    <td className="px-4 py-3 font-mono font-bold text-[#FF6B00]">{m.actual !== undefined ? m.actual + '°' : 'N/A'}</td>
                    <td className="px-4 py-3 font-mono text-zinc-550">{m.standard}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. Response / Analysis Comparison */}
        <section className="mb-4 flex-1">
          <h3 className="text-sm font-bold text-zinc-900 uppercase tracking-wider mb-3 border-b border-zinc-200 pb-2">AI Analysis Comparison</h3>
          
          <div className="grid grid-cols-2 gap-4">
            {/* Raw Angle (Numbers Only) */}
            <div className="border border-zinc-200 rounded-none p-4 bg-zinc-50 flex flex-col">
              <div className="flex justify-between items-center mb-3 pb-2 border-b border-zinc-200">
                <h4 className="text-xs font-bold text-zinc-650 uppercase">Raw Angle Analysis</h4>
                <span className={"text-[10px] font-bold px-2 py-0.5 rounded-none uppercase " + getGradeStyle(numbersOnlyOutput?.evaluation?.mechanical_grade || 'C')}>
                  Grade {numbersOnlyOutput?.evaluation?.mechanical_grade || 'C'}
                </span>
              </div>
              
              <div className="flex-1 text-xs text-zinc-800 space-y-3">
                <div>
                  <strong className="text-zinc-500 block mb-1 uppercase font-mono text-[9px] tracking-wider">Summary:</strong>
                  <p className="leading-relaxed text-zinc-700">{numbersOnlyOutput?.evaluation?.technical_summary || "No summary available."}</p>
                </div>
                <div>
                  <strong className="text-rose-600 block mb-1 uppercase font-mono text-[9px] tracking-wider">Key Weaknesses:</strong>
                  <ul className="list-disc pl-4 space-y-1 text-rose-700">
                    {numbersOnlyOutput?.evaluation?.weaknesses?.map((w: string, i: number) => <li key={i}>{w}</li>) || <li>None noted.</li>}
                  </ul>
                </div>
                <div>
                  <strong className="text-[#FF6B00] block mb-1 uppercase font-mono text-[9px] tracking-wider">Coaching Tip:</strong>
                  <p className="italic bg-white p-2 rounded-none border border-zinc-200 font-medium">{numbersOnlyOutput?.vernacular_feedback?.coaching_tips_hindi || "No tip available."}</p>
                </div>
              </div>
            </div>

            {/* Vision Enhanced */}
            <div className="border-2 border-[#FF6B00] rounded-none p-4 bg-white flex flex-col relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-[#FF6B00] text-white text-[8px] font-bold px-2 py-1 uppercase">Vision Enhanced</div>
              
              <div className="flex justify-between items-center mb-3 pb-2 border-b border-zinc-200">
                <h4 className="text-xs font-bold text-[#FF6B00] uppercase">With Image/Video</h4>
                <span className={"text-[10px] font-bold px-2 py-0.5 rounded-none uppercase " + getGradeStyle(agentOutput?.evaluation?.mechanical_grade || 'C')}>
                  Grade {agentOutput?.evaluation?.mechanical_grade || 'C'}
                </span>
              </div>

              {capturedFrameUrl && (
                <div className="mb-3 flex justify-center bg-zinc-50 rounded-none border border-zinc-200 p-1">
                  <img src={capturedFrameUrl} alt="Analyzed Frame" className="h-20 object-contain rounded-none" />
                </div>
              )}
              
              <div className="flex-1 text-xs text-zinc-800 space-y-3">
                <div>
                  <strong className="text-zinc-500 block mb-1 uppercase font-mono text-[9px] tracking-wider">Visual Summary:</strong>
                  <p className="leading-relaxed text-zinc-700">{agentOutput?.evaluation?.technical_summary || "No visual summary available."}</p>
                </div>
                <div>
                  <strong className="text-[#FF6B00] block mb-1 uppercase font-mono text-[9px] tracking-wider">Contextual Tip (Awadhi):</strong>
                  <p className="italic bg-zinc-50 p-2 rounded-none border border-zinc-200 font-medium text-[#FF6B00]">{agentOutput?.vernacular_feedback?.coaching_tips_awadhi || "No tip available."}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Final Grade and Verdict */}
        <section className="mt-auto pt-4 border-t-2 border-[#FF6B00] flex items-center justify-between bg-zinc-50 p-4 rounded-none border border-zinc-200">
          <div className="flex-1 pr-6">
            <h3 className="text-sm font-extrabold text-zinc-950 uppercase tracking-wider mb-1">Final Verdict</h3>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Based on multimodal analysis combining joint telemetry and spatial visual processing, the player exhibits a 
              <strong className="text-zinc-950 font-bold"> Grade {finalGrade}</strong> mechanism. Focus on the vision-enhanced feedback for holistic improvement.
            </p>
          </div>
          <div className="shrink-0 flex flex-col items-center justify-center bg-white border border-zinc-200 rounded-none p-4 shadow-sm min-w-[120px]">
            <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider mb-1">Overall Grade</span>
            <span className={"text-4xl font-black rounded-none px-4 py-1 " + getGradeStyle(finalGrade)}>
              {finalGrade}
            </span>
          </div>
        </section>

      </div>
    </div>
  );
}
