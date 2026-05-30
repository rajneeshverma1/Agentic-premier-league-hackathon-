"use client";

import React, { useEffect, useState } from "react";

export default function ScoutingReportPage() {
  const [data, setData] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendStatus, setSendStatus] = useState<{ success?: boolean; message?: string; previewUrl?: string } | null>(null);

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

  if (!data) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#fbf8ff] text-[#2c3149]">
        <p className="text-sm font-semibold">Loading Report Data...</p>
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
      case "A": return "bg-[#d1fae5] text-[#065f46] border border-[#34d399]";
      case "B": return "bg-[#fef3c7] text-[#92400e] border border-[#fbbf24]";
      case "C":
      default: return "bg-[#fee2e2] text-[#991b1b] border border-[#f87171]";
    }
  };

  const finalGrade = agentOutput?.evaluation?.mechanical_grade || numbersOnlyOutput?.evaluation?.mechanical_grade || "C";

  return (
    <div className="report-wrapper bg-[#ecedff] min-h-screen py-8 print:py-0 print:bg-white flex flex-col items-center gap-6">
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
      <div className="w-[210mm] bg-white rounded-2xl shadow-xl p-6 flex flex-col md:flex-row gap-4 justify-between items-center print:hidden border border-[#ecedff] max-w-full">
        <div>
          <h2 className="text-lg font-black text-[#2c3149] flex items-center gap-2">
            🏏 PitchVision Dossier Controls
          </h2>
          <p className="text-xs text-[#595e78]">
            Print or securely dispatch this biomechanical evaluation report directly to coaches or scouts.
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Print Button */}
          <button 
            onClick={() => window.print()}
            className="flex items-center gap-2 bg-[#f3f2ff] text-[#4a4bd7] border border-[#ecedff] hover:bg-[#e8e7ff] px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            🖨️ Print Dossier
          </button>

          {/* Email Dispatch Form */}
          <form onSubmit={handleSendEmail} className="flex items-center gap-2 flex-1 md:flex-initial min-w-[280px]">
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter coach or scout's email..."
              required
              className="bg-[#fbf8ff] border border-[#ecedff] text-xs px-3 py-2.5 rounded-xl flex-1 outline-none focus:border-[#4a4bd7] focus:ring-1 focus:ring-[#4a4bd7] text-[#2c3149] transition-all"
            />
            <button 
              type="submit" 
              disabled={isSending}
              className="bg-[#4a4bd7] text-white hover:bg-[#3d3dcb] disabled:bg-[#8e90e6] px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md hover:shadow-lg active:scale-95 cursor-pointer shrink-0"
            >
              {isSending ? "Sending..." : "📧 Send"}
            </button>
          </form>
        </div>
      </div>

      {/* Success/Error Toast notification */}
      {sendStatus && (
        <div className={`w-[210mm] rounded-xl px-5 py-4 border print:hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-2 shadow-md animate-fade-in max-w-full ${
          sendStatus.success 
            ? "bg-[#d1fae5] border-[#34d399] text-[#065f46]" 
            : "bg-[#fee2e2] border-[#f87171] text-[#991b1b]"
        }`}>
          <div className="text-xs font-semibold">
            {sendStatus.success ? "✅ " : "❌ "} {sendStatus.message}
          </div>
          {sendStatus.previewUrl && (
            <a 
              href={sendStatus.previewUrl} 
              target="_blank" 
              rel="noopener noreferrer"
              className="bg-[#065f46] text-white hover:bg-[#044e39] text-[10px] font-bold px-3 py-1.5 rounded-lg shadow transition-all uppercase tracking-wider shrink-0 cursor-pointer"
            >
              🔍 Click to Preview Email
            </a>
          )}
        </div>
      )}

      {/* A4 Container */}
      <div className="a4-page w-[210mm] min-h-[297mm] bg-white shadow-2xl p-[15mm] flex flex-col font-sans text-[#2c3149] relative">

        {/* 1. Header Section */}
        <header className="border-b-[3px] border-[#4a4bd7] pb-3 mb-4 flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-extrabold text-[#2c3149] tracking-tight uppercase">Scouting Report</h1>
            <p className="text-xs font-bold text-[#4a4bd7] mt-1 tracking-widest uppercase">PitchVision AI • Biomechanics</p>
          </div>
          <div className="text-right text-[10px] text-[#595e78] font-mono">
            <p>ID: PV-LKO-{Math.floor(1000 + Math.random() * 9000)}</p>
            <p>Date: {analysisTimestamp || new Date().toLocaleDateString()}</p>
            <p>Mode: {isImage ? "Static Image" : "Video Frame"}</p>
          </div>
        </header>

        {/* Player Info Block */}
        <section className="bg-[#f3f2ff] rounded-xl p-4 mb-4 border border-[#ecedff] flex justify-between items-center">
          <div>
            <p className="text-[10px] uppercase font-bold text-[#742fe5] tracking-wider mb-1">Player Profile</p>
            <h2 className="text-xl font-black text-[#2c3149]">{playerName}</h2>
          </div>
          <div className="text-right">
            <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-xs">
              <span className="text-[#5c5e6e] font-semibold text-left">Location:</span>
              <span className="font-bold text-[#2c3149] text-right">{location}</span>
              <span className="text-[#5c5e6e] font-semibold text-left">Discipline:</span>
              <span className="font-bold text-[#2c3149] text-right">{discipline} ({hand}-hand)</span>
              <span className="text-[#5c5e6e] font-semibold text-left">Bio Accuracy:</span>
              <span className="font-bold text-[#4a4bd7] text-right">{engineAnalysis?.match_percentage ?? 80}%</span>
            </div>
          </div>
        </section>

        {/* 2. Numbers Block */}
        <section className="mb-4">
          <h3 className="text-sm font-bold text-[#2c3149] uppercase tracking-wider mb-3 border-b border-[#ecedff] pb-2">Biomechanical Telemetry</h3>
          <div className="overflow-hidden rounded-xl border border-[#ecedff]">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#fbf8ff] text-xs uppercase text-[#595e78] font-bold">
                <tr>
                  <th className="px-4 py-3 border-b border-[#ecedff]">Parameter</th>
                  <th className="px-4 py-3 border-b border-[#ecedff]">Actual Value</th>
                  <th className="px-4 py-3 border-b border-[#ecedff]">Standard Expected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ecedff]">
                {metrics.map((m, idx) => (
                  <tr key={idx} className="bg-white">
                    <td className="px-4 py-3 font-semibold text-[#5c5e6e]">{m.name}</td>
                    <td className="px-4 py-3 font-mono font-bold text-[#4a4bd7]">{m.actual !== undefined ? m.actual + '°' : 'N/A'}</td>
                    <td className="px-4 py-3 font-mono text-[#5c5e6e]">{m.standard}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. Response / Analysis Comparison */}
        <section className="mb-4 flex-1">
          <h3 className="text-sm font-bold text-[#2c3149] uppercase tracking-wider mb-3 border-b border-[#ecedff] pb-2">AI Analysis Comparison</h3>
          
          <div className="grid grid-cols-2 gap-4">
            {/* Raw Angle (Numbers Only) */}
            <div className="border border-[#ecedff] rounded-xl p-4 bg-[#fbf8ff] flex flex-col">
              <div className="flex justify-between items-center mb-3 pb-2 border-b border-[#ecedff]">
                <h4 className="text-xs font-bold text-[#5c5e6e] uppercase">Raw Angle Analysis</h4>
                <span className={"text-[10px] font-bold px-2 py-0.5 rounded-full uppercase " + getGradeStyle(numbersOnlyOutput?.evaluation?.mechanical_grade || 'C')}>
                  Grade {numbersOnlyOutput?.evaluation?.mechanical_grade || 'C'}
                </span>
              </div>
              
              <div className="flex-1 text-xs text-[#2c3149] space-y-3">
                <div>
                  <strong className="text-[#595e78] block mb-1">Summary:</strong>
                  <p className="leading-relaxed">{numbersOnlyOutput?.evaluation?.technical_summary || "No summary available."}</p>
                </div>
                <div>
                  <strong className="text-rose-600 block mb-1">Key Weaknesses:</strong>
                  <ul className="list-disc pl-4 space-y-1 text-rose-700">
                    {numbersOnlyOutput?.evaluation?.weaknesses?.map((w: string, i: number) => <li key={i}>{w}</li>) || <li>None noted.</li>}
                  </ul>
                </div>
                <div>
                  <strong className="text-[#4a4bd7] block mb-1">Coaching Tip:</strong>
                  <p className="italic bg-white p-2 rounded border border-[#ecedff]">{numbersOnlyOutput?.vernacular_feedback?.coaching_tips_hindi || "No tip available."}</p>
                </div>
              </div>
            </div>

            {/* Vision Enhanced */}
            <div className="border-2 border-[#4a4bd7] rounded-xl p-4 bg-white flex flex-col relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-[#4a4bd7] text-white text-[8px] font-bold px-2 py-1 uppercase rounded-bl-lg">Vision Enhanced</div>
              
              <div className="flex justify-between items-center mb-3 pb-2 border-b border-[#ecedff]">
                <h4 className="text-xs font-bold text-[#4a4bd7] uppercase">With Image/Video</h4>
                <span className={"text-[10px] font-bold px-2 py-0.5 rounded-full uppercase " + getGradeStyle(agentOutput?.evaluation?.mechanical_grade || 'C')}>
                  Grade {agentOutput?.evaluation?.mechanical_grade || 'C'}
                </span>
              </div>

              {capturedFrameUrl && (
                <div className="mb-3 flex justify-center bg-[#fbf8ff] rounded-lg border border-[#ecedff] p-1">
                  <img src={capturedFrameUrl} alt="Analyzed Frame" className="h-20 object-contain rounded" />
                </div>
              )}
              
              <div className="flex-1 text-xs text-[#2c3149] space-y-3">
                <div>
                  <strong className="text-[#595e78] block mb-1">Visual Summary:</strong>
                  <p className="leading-relaxed">{agentOutput?.evaluation?.technical_summary || "No visual summary available."}</p>
                </div>
                <div>
                  <strong className="text-[#4a4bd7] block mb-1">Contextual Tip (Awadhi):</strong>
                  <p className="italic bg-[#f3f2ff] p-2 rounded border border-[#ecedff] font-medium text-[#4a4bd7]">{agentOutput?.vernacular_feedback?.coaching_tips_awadhi || "No tip available."}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Final Grade and Verdict */}
        <section className="mt-auto pt-4 border-t-2 border-[#4a4bd7] flex items-center justify-between bg-[#fbf8ff] p-4 rounded-xl">
          <div className="flex-1 pr-6">
            <h3 className="text-sm font-extrabold text-[#2c3149] uppercase tracking-wider mb-1">Final Verdict</h3>
            <p className="text-xs text-[#595e78] leading-relaxed">
              Based on multimodal analysis combining joint telemetry and spatial visual processing, the player exhibits a 
              <strong className="text-[#2c3149]"> Grade {finalGrade}</strong> mechanism. Focus on the vision-enhanced feedback for holistic improvement.
            </p>
          </div>
          <div className="shrink-0 flex flex-col items-center justify-center bg-white border border-[#ecedff] rounded-2xl p-4 shadow-sm min-w-[120px]">
            <span className="text-[10px] text-[#595e78] font-bold uppercase tracking-wider mb-1">Overall Grade</span>
            <span className={"text-4xl font-black rounded-lg px-4 py-1 " + getGradeStyle(finalGrade)}>
              {finalGrade}
            </span>
          </div>
        </section>

      </div>
    </div>
  );
}
