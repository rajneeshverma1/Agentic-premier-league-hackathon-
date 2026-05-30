"use client";

import React, { useEffect, useRef, useState } from "react";
import { 
  Activity, 
  Award, 
  Camera,
  CheckCircle, 
  ChevronRight, 
  ChevronLeft,
  Cpu, 
  Lock,
  Menu,
  MessageSquare, 
  Play, 
  Pause, 
  RefreshCw, 
  Share2, 
  TrendingUp, 
  Upload, 
  User, 
  Video, 
  AlertCircle
} from "lucide-react";

// Types for joint positions
interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

// Simulated log entry
interface LogEntry {
  timestamp: string;
  message: string;
  agent: "System" | "Telemetry" | "Evaluation" | "Liaison" | "Scout" | "Dispatch";
  status: "info" | "success" | "warning" | "error" | "processing";
}

export default function Home() {
  // Config & State
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [playerName, setPlayerName] = useState("Aditya Verma");
  const [location, setLocation] = useState("Aliganj Maidan, Lucknow");
  const [discipline, setDiscipline] = useState<"Fast Bowling" | "Cover Drive">("Fast Bowling");
  const [hand, setHand] = useState<"right" | "left">("right");
  
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [isImage, setIsImage] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isWebcamActive, setIsWebcamActive] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [progress, setProgress] = useState(0);

  // Vision references & instances
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef<number | null>(null);
  const landmarksRef = useRef<Record<number, Landmark> | null>(null);
  
  const [poseLandmarker, setPoseLandmarker] = useState<any>(null);
  const [calculatedBiometrics, setCalculatedBiometrics] = useState<any>(null);
  const [engineAnalysis, setEngineAnalysis] = useState<any>(null);
  const [agentOutput, setAgentOutput] = useState<any>(null);
  const [numbersOnlyOutput, setNumbersOnlyOutput] = useState<any>(null);
  const [capturedFrameUrl, setCapturedFrameUrl] = useState<string | null>(null);
  const [analysisTimestamp, setAnalysisTimestamp] = useState<string | null>(null);

  // Terminal Console Logs State
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const addLog = (message: string, agent: LogEntry["agent"], status: LogEntry["status"]) => {
    setLogs((prev) => [
      ...prev,
      {
        timestamp: new Date().toLocaleTimeString(),
        message,
        agent,
        status
      }
    ]);
  };

  useEffect(() => {
    setIsMounted(true);
    addLog("GullyScout Engine Core initialized.", "System", "info");
  }, []);

  // 1. Dynamic MediaPipe Pose Landmarker client-side initialization
  useEffect(() => {
    const initPose = async () => {
      addLog("🤖 Loading MediaPipe Pose Vision Model from jsDelivr CDN...", "System", "processing");
      try {
        const vision = await import("@mediapipe/tasks-vision");
        const { FilesetResolver, PoseLandmarker } = vision;
        const filesetResolver = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
        );
        const landmarker = await PoseLandmarker.createFromOptions(filesetResolver, {
          baseOptions: {
            modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task",
            delegate: "GPU"
          },
          runningMode: "VIDEO",
          numPoses: 1
        });
        setPoseLandmarker(landmarker);
        setIsModelLoaded(true);
        addLog("✅ MediaPipe Client Edge Pose Landmarker successfully compiled.", "System", "success");
      } catch (err: any) {
        console.error("Pose Landmarker initialization failed:", err);
        addLog(`❌ Pose Landmarker model failed to load: ${err.message}`, "System", "error");
      }
    };
    initPose();
  }, []);

  // 2. Real-time requestAnimationFrame loop for drawing coordinates overlay
  const renderFrameLoop = () => {
    if (!videoRef.current || !canvasRef.current || !poseLandmarker) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    if (ctx && video.readyState >= 2) {
      // Fit canvas exactly over video size
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Perform Pose detection on current video timestamp
      const timestamp = performance.now();
      const results = poseLandmarker.detectForVideo(video, timestamp);

      if (results.landmarks && results.landmarks.length > 0) {
        const landmarksList = results.landmarks[0];
        
        // Save raw landmarks coordinates mapped to their standard indices
        const mappedLandmarks: Record<number, Landmark> = {};
        landmarksList.forEach((lm: any, idx: number) => {
          mappedLandmarks[idx] = { x: lm.x, y: lm.y, z: lm.z, visibility: lm.visibility };
        });
        landmarksRef.current = mappedLandmarks;

        // Draw custom high-visibility neon skeleton
        drawNeonSkeleton(ctx, landmarksList, canvas.width, canvas.height);
      }
    }

    if (isPlaying) {
      requestRef.current = requestAnimationFrame(renderFrameLoop);
    }
  };

  useEffect(() => {
    if (isPlaying) {
      requestRef.current = requestAnimationFrame(renderFrameLoop);
    } else if (requestRef.current) {
      cancelAnimationFrame(requestRef.current);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlaying, poseLandmarker]);

  useEffect(() => {
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // High-fidelity custom canvas renderer
  const drawNeonSkeleton = (ctx: CanvasRenderingContext2D, landmarks: any[], w: number, h: number) => {
    // 33 standard joint coordinates
    const scalePt = (lm: any) => ({ x: lm.x * w, y: lm.y * h });

    // Drawing joints circles
    landmarks.forEach((lm, idx) => {
      if (lm.visibility > 0.5) {
        const pt = scalePt(lm);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4, 0, 2 * Math.PI);
        ctx.fillStyle = "#742fe5"; // Indigo Modern Violet
        ctx.shadowColor = "#742fe5";
        ctx.shadowBlur = 6;
        ctx.fill();
        ctx.shadowBlur = 0; // Reset blur
      }
    });

    // Drawing key connecting bones links
    const connections = [
      [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], // Upper body
      [11, 23], [12, 24], [23, 24],                     // Shoulders & Hips box
      [23, 25], [25, 27], [24, 26], [26, 28]              // Legs
    ];

    ctx.strokeStyle = "rgba(74, 75, 215, 0.8)"; // Indigo Modern Indigo
    ctx.lineWidth = 2.5;

    connections.forEach(([p1, p2]) => {
      const lm1 = landmarks[p1];
      const lm2 = landmarks[p2];
      if (lm1 && lm2 && lm1.visibility > 0.5 && lm2.visibility > 0.5) {
        const pt1 = scalePt(lm1);
        const pt2 = scalePt(lm2);
        ctx.beginPath();
        ctx.moveTo(pt1.x, pt1.y);
        ctx.lineTo(pt2.x, pt2.y);
        ctx.stroke();
      }
    });

    // Drawing Angle Labels for Verification
    if (landmarksRef.current) {
      const lms = landmarksRef.current;
      ctx.font = "bold 14px monospace";
      ctx.fillStyle = "#742fe5"; // Violet for style
      ctx.shadowBlur = 4;
      ctx.shadowColor = "white"; // White background glow for visibility on dark video

      if (discipline === "Fast Bowling") {
        const armNodes = hand === "right" ? [12, 14, 16] : [11, 13, 15];
        const kneeNodes = hand === "right" ? [23, 25, 27] : [24, 26, 28];
        
        const elbowPt = scalePt(lms[armNodes[1]]);
        const kneePt = scalePt(lms[kneeNodes[1]]);
        
        const elbowAngle = calculateAngle3D(lms[armNodes[0]], lms[armNodes[1]], lms[armNodes[2]]);
        const kneeAngle = calculateAngle3D(lms[kneeNodes[0]], lms[kneeNodes[1]], lms[kneeNodes[2]]);

        ctx.fillText(`${elbowAngle.toFixed(1)}°`, elbowPt.x + 10, elbowPt.y);
        ctx.fillText(`${kneeAngle.toFixed(1)}°`, kneePt.x + 10, kneePt.y);
      } else {
        const armNodes = hand === "right" ? [11, 13, 15] : [12, 14, 16];
        const kneeNodes = hand === "right" ? [23, 25, 27] : [24, 26, 28];
        
        const elbowPt = scalePt(lms[armNodes[1]]);
        const kneePt = scalePt(lms[kneeNodes[1]]);
        
        const elbowAngle = calculateAngle3D(lms[armNodes[0]], lms[armNodes[1]], lms[armNodes[2]]);
        const kneeAngle = calculateAngle3D(lms[kneeNodes[0]], lms[kneeNodes[1]], lms[kneeNodes[2]]);

        ctx.fillText(`${elbowAngle.toFixed(1)}°`, elbowPt.x + 10, elbowPt.y);
        ctx.fillText(`${kneeAngle.toFixed(1)}°`, kneePt.x + 10, kneePt.y);
      }
      ctx.shadowBlur = 0;
    }
  };

  // 3. Mathematical Vector Trigonometry calculation (Client Edge)
  const calculateAngle3D = (a: Landmark, b: Landmark, c: Landmark): number => {
    const vec_ba = { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
    const vec_bc = { x: c.x - b.x, y: c.y - b.y, z: c.z - b.z };

    const dotProduct = vec_ba.x * vec_bc.x + vec_ba.y * vec_bc.y + vec_ba.z * vec_bc.z;
    const norm_ba = Math.sqrt(vec_ba.x * vec_ba.x + vec_ba.y * vec_ba.y + vec_ba.z * vec_ba.z);
    const norm_bc = Math.sqrt(vec_bc.x * vec_bc.x + vec_bc.y * vec_bc.y + vec_bc.z * vec_bc.z);

    if (norm_ba === 0 || norm_bc === 0) return 0.0;
    
    let cosAngle = dotProduct / (norm_ba * norm_bc);
    cosAngle = Math.max(-1, Math.min(1, cosAngle));
    return (Math.acos(cosAngle) * 180.0) / Math.PI;
  };

  const evaluateBiometricsClientSide = (landmarks: Record<number, Landmark>) => {
    // Standard MediaPipe index indices
    // 12: Right Shoulder, 14: Right Elbow, 16: Right Wrist
    // 23: Left Hip, 25: Left Knee, 27: Left Ankle
    
    try {
      if (discipline === "Fast Bowling") {
        const armNodes = hand === "right" ? [12, 14, 16] : [11, 13, 15];
        const frontLegNodes = hand === "right" ? [23, 25, 27] : [24, 26, 28];
        const torsoNodes = hand === "right" ? [11, 12, 24] : [12, 11, 23];

        const elbow = calculateAngle3D(landmarks[armNodes[0]], landmarks[armNodes[1]], landmarks[armNodes[2]]);
        const knee = calculateAngle3D(landmarks[frontLegNodes[0]], landmarks[frontLegNodes[1]], landmarks[frontLegNodes[2]]);
        const torso = calculateAngle3D(landmarks[torsoNodes[0]], landmarks[torsoNodes[1]], landmarks[torsoNodes[2]]);

        const flexion = Math.abs(180.0 - elbow);
        let chucking = "Low";
        if (flexion > 15.0) chucking = "High Risk (Illegal Action)";
        else if (flexion > 10.0) chucking = "Moderate (Watch Elbow)";

        let kneeBraced = "Optimal";
        if (knee < 150.0) kneeBraced = "Soft Knee (Losing Force)";
        else if (knee > 178.0) kneeBraced = "Overextended (Injury Risk)";

        // Recalibrated penalty: camera angle causes ~10-20deg of phantom flexion,
        // so a 15-deg ICC threshold is extended to 25-deg for side-on footage.
        const adjustedFlexion = Math.max(0, flexion - 10); // subtract 10deg camera-angle offset
        const elbowMatch = Math.max(0, 100 - adjustedFlexion * 3.5);
        let kneeMatch = 100;
        if (knee < 155.0) kneeMatch = Math.max(0, 100 - (155 - knee) * 1.8);
        else if (knee > 178.0) kneeMatch = Math.max(0, 100 - (knee - 178) * 5);

        const matchPercentage = elbowMatch * 0.6 + kneeMatch * 0.4;

        return {
          biometrics: {
            bowling_arm_elbow_angle: Number(elbow.toFixed(1)),
            front_knee_bracing_angle: Number(knee.toFixed(1)),
            torso_lateral_flexion_angle: Number(torso.toFixed(1))
          },
          analysis: {
            chucking_risk: chucking,
            knee_bracing_quality: kneeBraced,
            match_percentage: Number(matchPercentage.toFixed(1))
          }
        };
      } else {
        // Cover Drive
        const armNodes = hand === "right" ? [11, 13, 15] : [12, 14, 16];
        const frontLegNodes = hand === "right" ? [23, 25, 27] : [24, 26, 28];
        const headNode = 0; // Nose
        
        const elbow = calculateAngle3D(landmarks[armNodes[0]], landmarks[armNodes[1]], landmarks[armNodes[2]]);
        const knee = calculateAngle3D(landmarks[frontLegNodes[0]], landmarks[frontLegNodes[1]], landmarks[frontLegNodes[2]]);
        
        // Head horizontal stability relative to front knee
        const noseX = landmarks[headNode].x;
        const kneeX = landmarks[frontLegNodes[1]].x;
        const headAlignment = Math.abs(noseX - kneeX);
        const headStability = headAlignment > 0.15 ? "Falling Off (Off-balance)" : "Balanced";

        let elbowQuality = "Optimal High Elbow";
        if (elbow > 110.0) elbowQuality = "Elbow Too Low (Uncontrolled)";
        else if (elbow < 60.0) elbowQuality = "Elbow Over-bent (Cramped)";

        let kneeFlex = "Optimal Weight Transfer";
        if (knee > 145.0) kneeFlex = "Knee Stiff (Weight Back)";
        else if (knee < 110.0) kneeFlex = "Knee Over-bent (Over-committed)";

        // Recalibrated: wider optimal elbow window for batting
        const elbowMatch = elbow < 65.0 ? Math.max(0, 100 - (65 - elbow) * 2) : (elbow > 100.0 ? Math.max(0, 100 - (elbow - 100) * 2) : 100);
        const kneeMatch = knee < 115.0 ? Math.max(0, 100 - (115 - knee) * 2.5) : (knee > 145.0 ? Math.max(0, 100 - (knee - 145) * 2.5) : 100);
        const matchPercentage = elbowMatch * 0.5 + kneeMatch * 0.5;

        return {
          biometrics: {
            leading_elbow_angle: Number(elbow.toFixed(1)),
            front_knee_flex_angle: Number(knee.toFixed(1)),
            head_alignment: Number(headAlignment.toFixed(2))
          },
          analysis: {
            leading_elbow_quality: elbowQuality,
            knee_flexion_quality: kneeFlex,
            head_stability_status: headStability,
            match_percentage: Number(matchPercentage.toFixed(1))
          }
        };
      }
    } catch (err) {
      console.error("Biometrics evaluation fail:", err);
      return null;
    }
  };

  // 4. E2E trigger: Freeze video, run maths and dispatch structured Prompt
  const handleFreezeAndAnalyze = async () => {
    const currentLandmarks = landmarksRef.current;
    
    if ((!isImage && !videoRef.current) || (isImage && !imageRef.current) || !currentLandmarks) {
      addLog("⚠️ Ingestion fail: No media loaded or joints skeleton not found.", "System", "warning");
      return;
    }

    if (!isImage && videoRef.current) {
      setIsPlaying(false);
      videoRef.current.pause();
    }
    
    setIsAnalyzing(true);
    addLog(`🔒 ${isImage ? "Image" : "Frame"} frozen. Extracting telemetry data...`, "System", "info");

    // Clear previous results to animate fresh loader
    setCalculatedBiometrics(null);
    setEngineAnalysis(null);
    setAgentOutput(null);
    setNumbersOnlyOutput(null);
    setCapturedFrameUrl(null);
    setAnalysisTimestamp(new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour12: true }));

    // Compute metrics
    const results = evaluateBiometricsClientSide(currentLandmarks);
    if (!results) {
      addLog("❌ Biomechanical calculations failed.", "System", "error");
      setIsAnalyzing(false);
      return;
    }

    setCalculatedBiometrics(results.biometrics);
    setEngineAnalysis(results.analysis);

    // Capture base64 screenshot of the current video/image frame
    let frameBase64 = null;
    try {
      const tempCanvas = document.createElement("canvas");
      const mediaElement = isImage ? imageRef.current : videoRef.current;
      if (mediaElement) {
        tempCanvas.width = isImage ? (mediaElement as HTMLImageElement).naturalWidth : (mediaElement as HTMLVideoElement).videoWidth;
        tempCanvas.height = isImage ? (mediaElement as HTMLImageElement).naturalHeight : (mediaElement as HTMLVideoElement).videoHeight;
        const tCtx = tempCanvas.getContext("2d");
        if (tCtx) {
          tCtx.drawImage(mediaElement, 0, 0, tempCanvas.width, tempCanvas.height);
          frameBase64 = tempCanvas.toDataURL("image/jpeg", 0.7);
          setCapturedFrameUrl(frameBase64); // store for report
        }
      }
    } catch (e) {
      console.error("Frame capture failed:", e);
    }

    // Dynamic, simulated multi-agent console typing animations
    await runAgentConsoleSimulator(results.biometrics, results.analysis);

    // Make two parallel API calls: numbers-only vs vision-enhanced
    try {
      addLog("🧠 Dispatching to AI agents: Numbers-Only + Vision-Enhanced in parallel...", "System", "processing");

      const basePayload = {
        player_name: playerName,
        location,
        discipline,
        hand,
        biometrics: results.biometrics,
        analysis: results.analysis,
      };

      const [numbersRes, visionRes] = await Promise.all([
        fetch("/api/scout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(basePayload) // No image
        }),
        fetch("/api/scout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...basePayload, frame_image: frameBase64 }) // With image
        })
      ]);

      const [numbersData, visionData] = await Promise.all([
        numbersRes.json(),
        visionRes.json()
      ]);

      setNumbersOnlyOutput(numbersData);
      setAgentOutput(visionData);

      addLog("📬 Dual-mode evaluation complete: Comparison ready.", "Evaluation", "success");
      
      if (visionData.outreach_dispatched) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        addLog("📧 Dispatch Agent: Autonomously dispatched dossier to UPCA Selectors.", "Dispatch", "success");
      }
    } catch (err: any) {
      addLog(`❌ AI Orchestration API request failed: ${err.message}`, "System", "error");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Realistic time delay simulators for agent presentation
  const runAgentConsoleSimulator = async (biometrics: any, analysis: any) => {
    const delay = (ms: number) => new Promise((res) => setTimeout(res, ms));

    addLog("📹 Telemetry Agent: Isolating joints coordinate lists.", "Telemetry", "processing");
    await delay(900);
    
    if (discipline === "Fast Bowling") {
      addLog(`📐 Telemetry: Bowling Arm Elbow computed at ${biometrics.bowling_arm_elbow_angle}°. Front Knee Bracing at ${biometrics.front_knee_bracing_angle}°.`, "Telemetry", "success");
      await delay(800);
      addLog(`🧠 Evaluation Agent: Biomechanical deviation assessment computed. Stance Match: ${analysis.match_percentage}%.`, "Evaluation", "processing");
      await delay(900);
      addLog(`🛡️ Compliance: Chucking action flex verified: ${analysis.chucking_risk}.`, "Evaluation", analysis.chucking_risk.includes("High") ? "error" : "success");
    } else {
      addLog(`📐 Telemetry: Leading Elbow computed at ${biometrics.leading_elbow_angle}°. Front Knee Flexion at ${biometrics.front_knee_flex_angle}°.`, "Telemetry", "success");
      await delay(800);
      addLog(`🧠 Evaluation Agent: Biomechanical deviation assessment computed. Stance Match: ${analysis.match_percentage}%.`, "Evaluation", "processing");
      await delay(900);
      addLog(`🛡️ Compliance: Head position stability verified: ${analysis.head_stability_status}.`, "Evaluation", "success");
    }

    await delay(700);
    addLog("🤖 Evaluation Agent: Cross-referencing benchmarks...", "Evaluation", "processing");
    await delay(1000);
  };

  // Video/Image Dropzone file reader
  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (isWebcamActive) {
        handleStopWebcam();
      }
      const isImg = file.type.startsWith("image/");
      setIsImage(isImg);
      setVideoFile(file);
      setVideoUrl(URL.createObjectURL(file));
      setIsPlaying(false);
      landmarksRef.current = null;
      setCalculatedBiometrics(null);
      setEngineAnalysis(null);
      setAgentOutput(null);
      addLog(`📹 Media Ingested successfully: ${file.name}`, "System", "success");
    }
  };

  const handleStartWebcam = async () => {
    addLog("📹 Requesting Webcam access for real-time stance tracking...", "System", "processing");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: "user"
        },
        audio: false
      });
      
      setIsImage(false);
      setIsWebcamActive(true);
      setVideoUrl("webcam");
      landmarksRef.current = null;
      setCalculatedBiometrics(null);
      setEngineAnalysis(null);
      setAgentOutput(null);
      addLog("✅ Webcam stream started. Stand in front of the camera for real-time biomechanical analysis!", "System", "success");
      
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().then(() => {
            setIsPlaying(true);
          }).catch(err => {
            console.error("Failed to play webcam stream:", err);
          });
        }
      }, 250);
    } catch (err: any) {
      console.error("Webcam access failed:", err);
      addLog(`❌ Webcam access failed: ${err.message}`, "System", "error");
    }
  };

  const handleStopWebcam = () => {
    addLog("📹 Stopping Live Webcam Tracking stream...", "System", "info");
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsWebcamActive(false);
    setIsPlaying(false);
    setVideoUrl(null);
  };

  const handleImageLoad = async () => {
    if (!imageRef.current || !canvasRef.current || !poseLandmarker) return;

    const img = imageRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    if (ctx) {
      canvas.width = img.clientWidth || img.naturalWidth;
      canvas.height = img.clientHeight || img.naturalHeight;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      try {
        await poseLandmarker.setOptions({ runningMode: "IMAGE" });
        const results = poseLandmarker.detect(img);

        if (results.landmarks && results.landmarks.length > 0) {
          const landmarksList = results.landmarks[0];
          const mappedLandmarks: Record<number, Landmark> = {};
          landmarksList.forEach((lm: any, idx: number) => {
            mappedLandmarks[idx] = { x: lm.x, y: lm.y, z: lm.z, visibility: lm.visibility };
          });
          landmarksRef.current = mappedLandmarks;

          drawNeonSkeleton(ctx, landmarksList, canvas.width, canvas.height);
          addLog("✅ Static pose landmarking complete.", "Telemetry", "success");
        } else {
          addLog("⚠️ Could not detect human skeleton in the image.", "Telemetry", "warning");
        }
        await poseLandmarker.setOptions({ runningMode: "VIDEO" });
      } catch (e) {
        console.error("Image landmarking failed", e);
      }
    }
  };

  const triggerUploadDropzone = () => {
    fileInputRef.current?.click();
  };



  return (
    <div className="min-h-screen bg-[#fbf8ff] text-[#2c3149] font-sans antialiased flex selection:bg-[#4a4bd7]/20 selection:text-[#4a4bd7]">
      
      {/* ==================== LEFT SIDEBAR NAVIGATION ==================== */}
      <aside className={`bg-[#f3f2ff] border-r border-[#ecedff] hidden md:flex flex-col shrink-0 justify-between h-screen sticky top-0 transition-all duration-300 ${isSidebarOpen ? "w-72 p-6" : "w-20 p-4 items-center"}`}>
        <div className="space-y-8 w-full">
          {/* Brand & Identity */}
          <div className={`flex items-center gap-3 ${!isSidebarOpen && "justify-center"}`}>
            <div className="w-10 h-10 shrink-0 rounded-xl bg-[#4a4bd7] flex items-center justify-center text-white shadow-md shadow-[#4a4bd7]/20">
              <Activity className="w-5 h-5" />
            </div>
            {isSidebarOpen && (
              <div className="overflow-hidden whitespace-nowrap">
                <h1 className="text-base font-bold tracking-tight text-[#2c3149] flex items-center gap-1.5">
                  PitchVision <span className="text-[#4a4bd7] font-mono text-[10px] px-2 py-0.5 rounded-full bg-white border border-[#acb0ce] font-semibold">AI</span>
                </h1>
                <p className="text-[10px] text-[#595e78] font-medium tracking-wide">BIOMECHANICAL SCOUTING // v4.0</p>
              </div>
            )}
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5 w-full">
            <button className={`w-full flex items-center ${isSidebarOpen ? "gap-3 px-4" : "justify-center px-0"} py-2.5 rounded-lg text-xs font-bold bg-[#4a4bd7] text-white transition-all text-left shadow-sm`}>
              <Activity className="w-4 h-4 shrink-0" />
              {isSidebarOpen && "Live Analysis"}
            </button>
            <button disabled className={`w-full flex items-center ${isSidebarOpen ? "gap-3 px-4 justify-between" : "justify-center px-0"} py-2.5 rounded-lg text-xs font-semibold text-[#595e78] opacity-60 cursor-not-allowed transition-all text-left`}>
              <div className="flex items-center gap-3">
                <User className="w-4 h-4 shrink-0" />
                {isSidebarOpen && "Player Library"}
              </div>
              {isSidebarOpen && <Lock className="w-3 h-3 text-[#595e78]" />}
            </button>
            <button disabled className={`w-full flex items-center ${isSidebarOpen ? "gap-3 px-4 justify-between" : "justify-center px-0"} py-2.5 rounded-lg text-xs font-semibold text-[#595e78] opacity-60 cursor-not-allowed transition-all text-left`}>
              <div className="flex items-center gap-3">
                <Cpu className="w-4 h-4 shrink-0" />
                {isSidebarOpen && "Biomechanical Models"}
              </div>
              {isSidebarOpen && <Lock className="w-3 h-3 text-[#595e78]" />}
            </button>
            <button disabled className={`w-full flex items-center ${isSidebarOpen ? "gap-3 px-4 justify-between" : "justify-center px-0"} py-2.5 rounded-lg text-xs font-semibold text-[#595e78] opacity-60 cursor-not-allowed transition-all text-left`}>
              <div className="flex items-center gap-3">
                <MessageSquare className="w-4 h-4 shrink-0" />
                {isSidebarOpen && "Execution Ledger"}
              </div>
              {isSidebarOpen && <Lock className="w-3 h-3 text-[#595e78]" />}
            </button>
          </nav>
        </div>

        {/* Sidebar Footer info */}
        <div className={`pt-6 border-t border-[#ecedff] text-[10px] text-[#595e78] space-y-1 w-full ${!isSidebarOpen && "text-center"}`}>
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 mb-2 rounded-lg bg-white border border-[#ecedff] hover:bg-[#ecedff] transition-colors mx-auto flex items-center justify-center">
            {isSidebarOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
          {isSidebarOpen && (
            <>
              <p className="font-semibold text-[#2c3149]">PitchVision AI Core</p>
              <p suppressHydrationWarning>Local time: {isMounted ? (analysisTimestamp || new Date().toLocaleTimeString()) : '--:--'}</p>
            </>
          )}
        </div>
      </aside>

      {/* ==================== MAIN CONTENT AREA ==================== */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Top Header Bar */}
        <header className="border-b border-[#ecedff] bg-white px-6 py-4 flex items-center justify-between sticky top-0 z-40">
          <div className="flex items-center gap-2">
            {/* Mobile Brand */}
            <div className="flex items-center gap-2 md:hidden">
              <div className="w-8 h-8 rounded-lg bg-[#4a4bd7] flex items-center justify-center text-white">
                <Activity className="w-4 h-4" />
              </div>
              <span className="font-bold text-sm">PitchVision AI</span>
            </div>
            <span className="hidden md:inline text-xs font-bold text-[#595e78] uppercase tracking-wider">Dashboard // Live Analysis Engine</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs bg-[#f3f2ff] border border-[#ecedff] rounded-full px-3 py-1 text-[#2c3149] font-semibold">
              <span className={isModelLoaded ? "w-2 h-2 rounded-full bg-[#10B981] shadow-sm" : "w-2 h-2 rounded-full bg-[#EF4444] animate-pulse shadow-sm"}></span>
              {isModelLoaded ? "Vision Edge Ready" : "Loading Model WASM..."}
            </div>
          </div>
        </header>

        {/* Scrollable central content feed */}
        <main className="flex-1 max-w-3xl w-full mx-auto p-6 space-y-6">
          
          {/* Card 1: Player Config Panel */}
          <div className="bg-white border border-[#ecedff] rounded-2xl shadow-[0_4px_16px_rgba(74,75,215,0.04)] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#f3f2ff] pb-3">
              <h3 className="text-xs font-bold text-[#2c3149] uppercase tracking-wider flex items-center gap-2">
                <User className="w-4 h-4 text-[#4a4bd7]" /> Player Configuration
              </h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-[#595e78] mb-1.5 uppercase tracking-wider">Player Name</label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 w-4 h-4 text-[#747995]" />
                  <input 
                    type="text" 
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    className="w-full bg-[#fbf8ff] border border-[#acb0ce] focus:border-[#4a4bd7] focus:ring-2 focus:ring-[#4a4bd7]/10 rounded-lg py-2 pl-9 pr-4 text-sm text-[#2c3149] focus:outline-none transition-all"
                    placeholder="E.g. Aditya Verma"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#595e78] mb-1.5 uppercase tracking-wider">Location / Venue</label>
                <div className="relative">
                  <Upload className="absolute left-3 top-2.5 w-4 h-4 text-[#747995]" />
                  <input 
                    type="text" 
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full bg-[#fbf8ff] border border-[#acb0ce] focus:border-[#4a4bd7] focus:ring-2 focus:ring-[#4a4bd7]/10 rounded-lg py-2 pl-9 pr-4 text-sm text-[#2c3149] focus:outline-none transition-all"
                    placeholder="E.g. Aliganj Maidan, Lucknow"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-[10px] font-bold text-[#595e78] mb-1.5 uppercase tracking-wider">Discipline</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDiscipline("Fast Bowling");
                      setCalculatedBiometrics(null);
                      setEngineAnalysis(null);
                      setAgentOutput(null);
                      addLog("🎯 Analysis mode set to Fast Bowling.", "System", "info");
                    }}
                    className={
                      discipline === "Fast Bowling" 
                        ? "flex-1 py-2.5 rounded-lg text-xs font-bold border transition-all flex items-center justify-center gap-2 bg-[#4a4bd7] border-[#4a4bd7] text-white shadow-md shadow-[#4a4bd7]/10" 
                        : "flex-1 py-2.5 rounded-lg text-xs font-bold border transition-all flex items-center justify-center gap-2 bg-[#fbf8ff] border-[#acb0ce] text-[#5c5e6e] hover:bg-[#f3f2ff]"
                    }
                  >
                    <Activity className="w-3.5 h-3.5" />
                    Fast Bowling
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDiscipline("Cover Drive");
                      setCalculatedBiometrics(null);
                      setEngineAnalysis(null);
                      setAgentOutput(null);
                      addLog("🏏 Analysis mode set to Cover Drive (Batting).", "System", "info");
                    }}
                    className={
                      discipline === "Cover Drive" 
                        ? "flex-1 py-2.5 rounded-lg text-xs font-bold border transition-all flex items-center justify-center gap-2 bg-[#4a4bd7] border-[#4a4bd7] text-white shadow-md shadow-[#4a4bd7]/10" 
                        : "flex-1 py-2.5 rounded-lg text-xs font-bold border transition-all flex items-center justify-center gap-2 bg-[#fbf8ff] border-[#acb0ce] text-[#5c5e6e] hover:bg-[#f3f2ff]"
                    }
                  >
                    <Award className="w-3.5 h-3.5" />
                    Cover Drive
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#595e78] mb-1.5 uppercase tracking-wider">Stance / Hand</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setHand("right")}
                    className={
                      hand === "right" 
                        ? "flex-1 py-2.5 rounded-lg text-xs font-bold border transition-all bg-[#4a4bd7]/10 border-[#4a4bd7] text-[#4a4bd7]" 
                        : "flex-1 py-2.5 rounded-lg text-xs font-bold border transition-all bg-[#fbf8ff] border-[#acb0ce] text-[#5c5e6e] hover:bg-[#f3f2ff]"
                    }
                  >
                    Right-Handed
                  </button>
                  <button
                    type="button"
                    onClick={() => setHand("left")}
                    className={
                      hand === "left" 
                        ? "flex-1 py-2.5 rounded-lg text-xs font-bold border transition-all bg-[#4a4bd7]/10 border-[#4a4bd7] text-[#4a4bd7]" 
                        : "flex-1 py-2.5 rounded-lg text-xs font-bold border transition-all bg-[#fbf8ff] border-[#acb0ce] text-[#5c5e6e] hover:bg-[#f3f2ff]"
                    }
                  >
                    Left-Handed
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Video/Image Upload Overlay Player */}
          <div className="bg-white border border-[#ecedff] rounded-2xl shadow-[0_4px_16px_rgba(74,75,215,0.04)] overflow-hidden flex flex-col relative group">
            {!videoUrl ? (
              <div className="w-full min-h-[320px] flex flex-col md:flex-row gap-4 p-5">
                {/* Option 1: File Upload */}
                <div 
                  onClick={triggerUploadDropzone}
                  className="flex-1 flex flex-col items-center justify-center p-6 text-center cursor-pointer border-2 border-dashed border-[#acb0ce] hover:border-[#4a4bd7] transition-all hover:bg-[#f3f2ff]/40 rounded-2xl group"
                >
                  <div className="w-14 h-14 rounded-2xl bg-[#ecedff] border border-[#acb0ce] flex items-center justify-center text-[#4a4bd7] group-hover:scale-105 transition-all mb-4">
                    <Video className="w-7 h-7" />
                  </div>
                  <h3 className="text-sm font-bold text-[#2c3149] mb-1">Upload Match Footage</h3>
                  <p className="text-xs text-[#595e78] max-w-xs mb-4">Browse or drag MP4 video / images</p>
                  <button type="button" className="px-4 py-2 rounded-lg bg-[#ecedff] hover:bg-[#e4e7ff] text-xs font-bold text-[#4a4bd7] border border-[#acb0ce] transition-all">
                    Select File
                  </button>
                  <input 
                    type="file" 
                    ref={fileInputRef}
                    onChange={handleVideoUpload}
                    accept="video/*,image/*"
                    className="hidden"
                  />
                </div>

                {/* Option 2: Live Webcam Tracking */}
                <div 
                  onClick={handleStartWebcam}
                  className="flex-1 flex flex-col items-center justify-center p-6 text-center cursor-pointer border-2 border-dashed border-[#acb0ce] hover:border-[#742fe5] transition-all hover:bg-[#fbf8ff] rounded-2xl group"
                >
                  <div className="w-14 h-14 rounded-2xl bg-[#f5f3ff] border border-[#acb0ce] flex items-center justify-center text-[#742fe5] group-hover:scale-105 transition-all mb-4">
                    <Camera className="w-7 h-7 animate-pulse" />
                  </div>
                  <h3 className="text-sm font-bold text-[#2c3149] mb-1">Live Webcam Tracking</h3>
                  <p className="text-xs text-[#595e78] max-w-xs mb-4">Real-time MediaPipe skeletal overlay</p>
                  <button type="button" className="px-4 py-2 rounded-lg bg-[#f5f3ff] hover:bg-[#ede9fe] text-xs font-bold text-[#742fe5] border border-[#acb0ce] transition-all">
                    Start Camera
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full relative flex flex-col items-center bg-[#ecedff]/30">
                {/* Media Container with absolute stacked canvas */}
                <div className="w-full relative flex items-center justify-center overflow-hidden">
                  {isImage ? (
                    <img
                      ref={imageRef}
                      src={videoUrl}
                      className="max-h-[380px] w-auto object-contain block"
                      onLoad={handleImageLoad}
                      crossOrigin="anonymous"
                      alt="Uploaded media"
                    />
                  ) : (
                    <video
                      ref={videoRef}
                      src={isWebcamActive ? undefined : videoUrl}
                      loop={!isWebcamActive}
                      playsInline
                      className="max-h-[380px] w-auto object-contain block"
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      crossOrigin="anonymous"
                    />
                  )}
                  <canvas
                    ref={canvasRef}
                    className="absolute top-0 left-0 w-full h-full pointer-events-none object-contain"
                  />
                </div>

                {/* Video controls / action bar */}
                <div className="w-full bg-white border-t border-[#ecedff] px-4 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {!isImage && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isPlaying) {
                            videoRef.current?.pause();
                          } else {
                            videoRef.current?.play();
                          }
                        }}
                        className="w-10 h-10 rounded-lg bg-white border border-[#acb0ce] hover:bg-[#fbf8ff] flex items-center justify-center text-[#2c3149] transition-colors"
                      >
                        {isPlaying ? <Pause className="w-4 h-4 text-[#4a4bd7]" /> : <Play className="w-4 h-4 fill-[#4a4bd7] text-[#4a4bd7]" />}
                      </button>
                    )}

                    {isWebcamActive ? (
                      <button
                        type="button"
                        onClick={handleStopWebcam}
                        className="px-3 py-2 rounded-lg bg-[#fee2e2] border border-[#f87171] hover:bg-[#fecaca] text-xs font-semibold text-[#991b1b] flex items-center gap-1.5 transition-colors"
                      >
                        <Pause className="w-3.5 h-3.5" />
                        Stop Camera
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={triggerUploadDropzone}
                        className="px-3 py-2 rounded-lg bg-white border border-[#acb0ce] hover:bg-[#fbf8ff] text-xs font-semibold text-[#5c5e6e] hover:text-[#2c3149] flex items-center gap-1.5 transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Swap Clip
                      </button>
                    )}
                    <input 
                      type="file" 
                      ref={fileInputRef}
                      onChange={handleVideoUpload}
                      accept="video/*,image/*"
                      className="hidden"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleFreezeAndAnalyze}
                    disabled={isAnalyzing || !isModelLoaded}
                    className={
                      isAnalyzing 
                        ? "px-5 py-2.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 border shadow-sm bg-[#e4e7ff] border-[#acb0ce] text-[#747995] cursor-not-allowed"
                        : "px-5 py-2.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 border shadow-sm bg-[#4a4bd7] hover:bg-[#3d3dcb] text-white border-[#4a4bd7] hover:scale-[1.01]"
                    }
                  >
                    <Cpu className={isAnalyzing ? "w-4 h-4 animate-spin" : "w-4 h-4"} />
                    {isAnalyzing ? "Analyzing Biomechanics..." : (isImage ? "Analyze Image" : "Freeze & Analyze")}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Guidelines Banner */}
          <div className="rounded-xl border border-[#ecedff] bg-[#f3f2ff] p-4 flex gap-3 text-xs text-[#595e78] leading-relaxed">
            <AlertCircle className="w-4 h-4 text-[#742fe5] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#2c3149] mb-0.5">Biomechanical Calibration Tip</p>
              <p>For the best analysis, ask the player to capture from a side-on or direct front profile. To evaluate fast bowlers, pause right at the **release keyframe**. For batsmen, pause at the **impact keyframe**.</p>
            </div>
          </div>

          {/* Card 3: Agent Execution Ledger */}
          <div className="bg-white border border-[#ecedff] rounded-2xl shadow-[0_4px_16px_rgba(74,75,215,0.04)] overflow-hidden flex flex-col h-[280px]">
            <div className="bg-[#f3f2ff] px-4 py-2.5 border-b border-[#ecedff] flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-[#4a4bd7] flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4a4bd7]/20 border border-[#4a4bd7]/50 animate-ping"></span>
                AGENT EXECUTION LEDGER
              </span>
              <span className="text-[10px] font-mono text-[#747995]">POLL_INTERVAL: Client Edge</span>
            </div>
            
            <div className="p-3 flex-1 overflow-y-auto space-y-1 bg-[#fbf8ff]/60">
              {[...logs].reverse().map((log, idx) => {
                const statusIcon = () => {
                  switch (log.status) {
                    case "success": return { icon: "✓", cls: "text-[#10B981] bg-emerald-50 border border-emerald-200" };
                    case "warning": return { icon: "!", cls: "text-amber-600 bg-amber-50 border border-amber-200" };
                    case "error": return { icon: "✕", cls: "text-rose-600 bg-rose-50 border border-rose-200" };
                    case "processing": return { icon: "◎", cls: "text-[#4a4bd7] bg-[#f3f2ff] border border-[#acb0ce] animate-pulse" };
                    default: return { icon: "·", cls: "text-[#595e78] bg-[#fbf8ff]" };
                  }
                };
                const agentColors: Record<string, string> = {
                  Telemetry: "text-[#4a4bd7] font-semibold", Evaluation: "text-[#742fe5] font-semibold",
                  Liaison: "text-amber-700 font-semibold", Scout: "text-[#10B981] font-semibold",
                  Dispatch: "text-teal-700 font-semibold", System: "text-[#595e78]"
                };
                const { icon, cls } = statusIcon();
                const cleanMsg = log.message.replace(/^[\p{Emoji}\s]+/u, "").trim();

                return (
                  <div key={idx} className="flex items-start gap-2 font-mono text-[11px] leading-snug py-0.5 border-b border-[#ecedff]/50 last:border-0">
                    <span className="text-[#747995] text-[10px] pt-0.5 shrink-0 w-[52px]">{log.timestamp}</span>
                    <span className={"shrink-0 w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold " + cls}>{icon}</span>
                    <span className={"shrink-0 font-semibold " + (agentColors[log.agent] || "text-[#595e78]")}>{log.agent}</span>
                    <span className="text-[#2c3149]">{cleanMsg}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Card 4: Telemetry Results */}
          {(calculatedBiometrics && engineAnalysis) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Telemetry metrics list */}
              <div className="bg-white border border-[#ecedff] rounded-2xl shadow-[0_4px_16px_rgba(74,75,215,0.04)] p-5 space-y-4">
                <h4 className="text-[10px] font-bold text-[#595e78] uppercase tracking-wider">Joint Telemetry</h4>
                
                {discipline === "Fast Bowling" ? (
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#595e78] font-medium">Elbow Flexion</span>
                        <span className="font-bold text-[#2c3149] font-mono">{calculatedBiometrics.bowling_arm_elbow_angle}°</span>
                      </div>
                      <div className="w-full h-1.5 bg-[#ecedff] rounded-full overflow-hidden">
                        <div className={calculatedBiometrics.bowling_arm_elbow_angle > 15 ? "h-full bg-rose-500" : "h-full bg-[#4a4bd7]"} style={{ width: Math.min(100, (calculatedBiometrics.bowling_arm_elbow_angle / 180) * 100) + "%" }}></div>
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#595e78] font-medium">Knee Brace Angle</span>
                        <span className="font-bold text-[#2c3149] font-mono">{calculatedBiometrics.front_knee_bracing_angle}°</span>
                      </div>
                      <div className="w-full h-1.5 bg-[#ecedff] rounded-full overflow-hidden">
                        <div className="h-full bg-[#4a4bd7]" style={{ width: Math.min(100, (calculatedBiometrics.front_knee_bracing_angle / 180) * 100) + "%" }}></div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#595e78] font-medium">Elbow Angle</span>
                        <span className="font-bold text-[#2c3149] font-mono">{calculatedBiometrics.leading_elbow_angle}°</span>
                      </div>
                      <div className="w-full h-1.5 bg-[#ecedff] rounded-full overflow-hidden">
                        <div className="h-full bg-[#4a4bd7]" style={{ width: Math.min(100, (calculatedBiometrics.leading_elbow_angle / 180) * 100) + "%" }}></div>
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#595e78] font-medium">Knee Stride Flex</span>
                        <span className="font-bold text-[#2c3149] font-mono">{calculatedBiometrics.front_knee_flex_angle}°</span>
                      </div>
                      <div className="w-full h-1.5 bg-[#ecedff] rounded-full overflow-hidden">
                        <div className="h-full bg-[#4a4bd7]" style={{ width: Math.min(100, (calculatedBiometrics.front_knee_flex_angle / 180) * 100) + "%" }}></div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Match accuracy circular score card */}
              <div className="bg-white border border-[#ecedff] rounded-2xl shadow-[0_4px_16px_rgba(74,75,215,0.04)] p-5 flex flex-col items-center justify-center text-center">
                <h4 className="text-[10px] font-bold text-[#595e78] uppercase tracking-wider mb-2 self-start">Bio Accuracy</h4>
                <div className="relative w-24 h-24 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                    <path className="text-[#ecedff]" strokeWidth="3" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    <path className="text-[#4a4bd7]" strokeWidth="3" strokeDasharray={engineAnalysis.match_percentage + ", 100"} strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  </svg>
                  <div className="absolute flex flex-col">
                    <span className="text-lg font-bold text-[#2c3149] font-mono">{engineAnalysis.match_percentage}%</span>
                    <span className="text-[8px] text-[#595e78] font-bold uppercase tracking-wider">Precision</span>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* Card 5: Multi-Modal Scouting Dossier (Comparison) */}
          {agentOutput ? (
            <div className="flex flex-col gap-6">

              {/* Section Header */}
              <div className="flex items-center justify-between border-b border-[#ecedff] pb-3">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#4a4bd7]" />
                  <h4 className="text-xs font-bold text-[#2c3149] uppercase tracking-wider">Multi-Modal Comparison</h4>
                </div>
                <span className="text-[10px] text-[#595e78] font-mono">ID: PV-LKO-{isMounted ? Math.floor(1000 + Math.random() * 9000) : "0000"}</span>
              </div>

              {/* Comparison explanation banner */}
              <div className="rounded-xl border border-[#acb0ce]/30 bg-[#f3f2ff] px-4 py-3 flex gap-2.5 items-start text-xs text-[#2c3149]">
                <TrendingUp className="w-4 h-4 shrink-0 mt-0.5 text-[#4a4bd7]" />
                <span>Both requests processed the <strong>exact same telemetry numbers</strong>. Only the Vision-Enhanced model received the live visual context.</span>
              </div>

              {/* Side-by-side columns */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                {/* --- NUMBERS ONLY COLUMN --- */}
                <div className="bg-white border border-[#acb0ce] rounded-2xl shadow-sm flex flex-col overflow-hidden">
                  {/* Column Header */}
                  <div className="flex items-center gap-2 px-4 py-3 bg-[#fbf8ff] border-b border-[#ecedff]">
                    <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">🔢 Numbers Only</span>
                    <div className="ml-auto">
                      {numbersOnlyOutput?.evaluation?.mechanical_grade && (() => {
                        const g = numbersOnlyOutput.evaluation.mechanical_grade;
                        return (
                          <span className={
                            g === 'A' 
                              ? "px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-emerald-100 text-emerald-800 border-emerald-300" 
                              : g === 'B' 
                                ? "px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-amber-100 text-amber-800 border-amber-300" 
                                : "px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-rose-100 text-rose-800 border-rose-300"
                          }>
                            {g === 'A' ? 'Grade A — Elite' : g === 'B' ? 'Grade B — Developing' : 'Grade C — Needs Work'}
                          </span>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="p-5 flex flex-col gap-4 flex-1">
                    {/* Summary */}
                    <div className="bg-[#fbf8ff] rounded-xl p-3 border border-[#ecedff]">
                      <p className="text-[9px] font-bold text-[#747995] uppercase tracking-wider mb-1">Analyst Summary</p>
                      <p className="text-xs text-[#595e78] leading-relaxed">{numbersOnlyOutput?.evaluation?.technical_summary || "—"}</p>
                    </div>

                    {/* Strengths */}
                    {numbersOnlyOutput?.evaluation?.strengths?.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[9px] font-bold text-[#747995] uppercase tracking-wider">Strengths</p>
                        {numbersOnlyOutput.evaluation.strengths.map((s: string, i: number) => (
                          <div key={i} className="flex gap-2 text-xs text-[#595e78] items-start">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 mt-1.5" />
                            <span>{s}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Weaknesses */}
                    {numbersOnlyOutput?.evaluation?.weaknesses?.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[9px] font-bold text-[#747995] uppercase tracking-wider">Weaknesses</p>
                        {numbersOnlyOutput.evaluation.weaknesses.map((w: string, i: number) => (
                          <div key={i} className="flex gap-2 text-xs text-[#595e78] items-start">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0 mt-1.5" />
                            <span>{w}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Coaching tips */}
                    {numbersOnlyOutput?.vernacular_feedback?.coaching_tips_hindi && (
                      <div className="bg-[#fbf8ff] rounded-xl p-3 border border-[#ecedff] mt-auto">
                        <p className="text-[9px] font-bold text-[#747995] uppercase tracking-wider mb-1">Hindi Coaching Tip</p>
                        <p className="text-[11px] text-[#595e78] leading-relaxed">{numbersOnlyOutput.vernacular_feedback.coaching_tips_hindi}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* --- VISION ENHANCED COLUMN --- */}
                <div className="bg-white border-2 border-[#4a4bd7] rounded-2xl shadow-sm flex flex-col overflow-hidden relative">
                  <div className="absolute top-0 right-0 bg-[#4a4bd7] text-white text-[8px] font-bold px-2 py-0.5 rounded-bl">RECOMMENDED</div>
                  {/* Column Header */}
                  <div className="flex items-center gap-2 px-4 py-3 bg-[#f3f2ff] border-b border-[#ecedff]">
                    <span className="text-[10px] font-bold text-[#4a4bd7] uppercase tracking-wider">📸 Vision Enhanced</span>
                    <div className="ml-auto pr-10 md:pr-0">
                      {agentOutput?.evaluation?.mechanical_grade && (() => {
                        const g = agentOutput.evaluation.mechanical_grade;
                        return (
                          <span className={
                            g === 'A' 
                              ? "px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-emerald-100 text-emerald-800 border-emerald-300" 
                              : g === 'B' 
                                ? "px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-amber-100 text-amber-800 border-amber-300" 
                                : "px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-rose-100 text-rose-800 border-rose-300"
                          }>
                            {g === 'A' ? 'Grade A — Elite' : g === 'B' ? 'Grade B — Developing' : 'Grade C — Needs Work'}
                          </span>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="p-5 flex flex-col gap-4 flex-1">
                    {/* Summary */}
                    <div className="bg-[#f3f2ff]/60 rounded-xl p-3 border border-[#ecedff]">
                      <p className="text-[9px] font-bold text-[#4a4bd7] uppercase tracking-wider mb-1">Vision-Grounded Summary</p>
                      <p className="text-xs text-[#2c3149] leading-relaxed">{agentOutput?.evaluation?.technical_summary || "—"}</p>
                    </div>

                    {/* Strengths */}
                    {agentOutput?.evaluation?.strengths?.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[9px] font-bold text-[#747995] uppercase tracking-wider">Strengths</p>
                        {agentOutput.evaluation.strengths.map((s: string, i: number) => (
                          <div key={i} className="flex gap-2 text-xs text-[#2c3149] items-start">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#4a4bd7] shrink-0 mt-1.5" />
                            <span>{s}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Weaknesses */}
                    {agentOutput?.evaluation?.weaknesses?.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[9px] font-bold text-[#747995] uppercase tracking-wider">Weaknesses</p>
                        {agentOutput.evaluation.weaknesses.map((w: string, i: number) => (
                          <div key={i} className="flex gap-2 text-xs text-[#2c3149] items-start">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0 mt-1.5" />
                            <span>{w}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Coaching tips */}
                    {agentOutput?.vernacular_feedback?.coaching_tips_hindi && (
                      <div className="bg-[#f3f2ff]/60 rounded-xl p-3 border border-[#ecedff] mt-auto">
                        <p className="text-[9px] font-bold text-[#4a4bd7] uppercase tracking-wider mb-1">Hindi Coaching Tip</p>
                        <p className="text-[11px] text-[#2c3149] leading-relaxed">{agentOutput.vernacular_feedback.coaching_tips_hindi}</p>
                      </div>
                    )}
                  </div>
                </div>

              </div>

              {/* Action buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    sessionStorage.setItem('pitchVisionReportData', JSON.stringify({
                      playerName, location, discipline, hand, calculatedBiometrics, engineAnalysis, agentOutput, numbersOnlyOutput, capturedFrameUrl, analysisTimestamp, isImage
                    }));
                    window.open('/report', '_blank');
                  }}
                  className="flex-1 py-3 rounded-lg text-xs font-bold bg-[#5c5e6e] hover:bg-[#4f5160] text-white flex items-center justify-center gap-1.5 transition-colors border border-[#5c5e6e] shadow-sm"
                >
                  Print Report
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sessionStorage.setItem('pitchVisionReportData', JSON.stringify({
                      playerName, location, discipline, hand, calculatedBiometrics, engineAnalysis, agentOutput, numbersOnlyOutput, capturedFrameUrl, analysisTimestamp, isImage
                    }));
                    window.open('/report', '_blank');
                  }}
                  className="flex-1 py-3 rounded-lg text-xs font-bold bg-[#4a4bd7] hover:bg-[#3d3dcb] text-white flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  View & Email PDF
                </button>
              </div>

            </div>
          ) : (
            <div className="bg-white border border-[#ecedff] rounded-2xl p-8 text-center flex flex-col items-center justify-center min-h-[260px] text-[#747995] shadow-[0_4px_16px_rgba(74,75,215,0.02)]">
              <Award className="w-12 h-12 text-[#ecedff] mb-3" />
              <h3 className="text-sm font-semibold text-[#2c3149] mb-1">No Scouting Profile Generated</h3>
              <p className="text-xs text-[#595e78] max-w-xs">Upload a cricket video/image, and click "Freeze & Analyze" to run the dual-mode biomechanical scoring engine.</p>
            </div>
          )}

        </main>

        {/* Footer */}
        <footer className="border-t border-[#ecedff] bg-white py-6 px-6 text-center text-xs text-[#595e78] space-y-1">
          <p>© 2026 PitchVision AI | Built with Next.js 14 edge engine and client-side computer vision.</p>
          <p>A grassroots scouting deployment dedicated to Lucknow's cricket leagues.</p>
        </footer>

      </div>



    </div>
  );
}

