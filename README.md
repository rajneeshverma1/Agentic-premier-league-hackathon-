# PitchVision AI 🏏

## 👥 Team Neural Nexus
*   **Mohd Tabish Khan** ([@m-tabish](https://gitlab.com/m-tabish))
  *   **Rajneesh Verma** ([@rajneeshverma1 ](https://gitlab.com/rajneeshverma1))

---

## 📖 Project Overview
**PitchVision AI** is an AI-powered biomechanical analysis platform designed for grassroots cricket scouting. By using client-side computer vision and the Gemini, it helps young players in local maidans (like those in Lucknow) get professional-grade coaching feedback and standardized scouting dossiers using just a video sample

**Demo Video Link:** [Watch here](https://drive.google.com/file/d/1QOCxON-JBW9EkeQ2OZ3K_8KHbZujddyb/view?usp=sharing)

---

## 🎯 The Core Problem
Lucknow has an incredible amount of raw cricket talent, but the path from street cricket to formal selection is broken:
*   **Lack of Local Scouting:** Professional scouts cannot visit every local park or neighborhood.
*   **Injury & Illegal Actions:** Young bowlers often develop "chucking" actions or high-impact knee bends without realizing it, leading to future injuries or disqualifications.
*   **Communication Gap:** There is a lack of professional sports portfolios for grassroots players to present to academies or UPCA selectors.

---

## 🛠️ Tech Stack & Tools
*   **Framework:** Next.js 14/15 (App Router)
*   **Language:** TypeScript
*   **Styling:** Tailwind CSS + `shadcn/ui` + Lucide Icons
*   **Computer Vision:** Google MediaPipe Pose (`@mediapipe/tasks-vision`) - Runs entirely client-side.
*   **AI Orchestration:** AI SDK
*   **LLM:** Google Gemini 1.5 Pro
*   **Deployment:** GitLab Pages

---

## 🚀 Setup & Run Instructions

### Prerequisites
*   Node.js (v18.17 or higher)
*   A Google Gemini API Key

### Local Setup
1.  **Clone the Repository:**
    ```bash
    git clone https://gitlab.com/m-tabish/neural-nex-apl.git
    cd neural-nex-apl
    ```
2.  **Install Dependencies:**
    ```bash
    npm install
    ```
3.  **Environment Variables:**
    Create a `.env.local` file in the root and add your API key:
    ```env
    GOOGLE_GENERATIVE_AI_API_KEY=your_gemini_api_key_here
    ```
4.  **Run Development Server:**
    ```bash
    npm run dev
    ```
    Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## ⚠️ Known Limitations & Incomplete Features
*   **Single-Player Focus:** The current vision engine works best when only one player is in the frame.
*   **Match Footage vs. Net Practice:** Currently calibrated for single-player, side-on or front-on net practice. Future iterations will use object detection bounding boxes to isolate the primary bowler/batsman from umpires and non-strikers before passing the cropped frame to MediaPipe.
*   **Camera Angle Sensitivity:** Math calculations are most accurate from direct side-on or front-on profiles; extreme diagonal angles may skew joint results.
*   **Vernacular Agent:** Currently disabled in the simplified refactor to focus on technical biomechanical accuracy; local dialect coaching tips are planned for the next release.
*   **Historical Tracking:** Currently, analysis is per-frame; a database for tracking a player's progress over time is yet to be implemented.

---

## 📧 Upgraded Direct Email PDF Dispatch System
The application now includes an active **Direct Email Scouting Dossier** dispatch form integrated into the home dashboard:
* **Interactive Panel:** Input any target email and dispatch the official PDF report directly.
* **Three-Stage Delivery Pipeline:** Attempts premium delivery via Resend API, falls back to custom SMTP settings, and automatically triggers dynamic Ethereal Testing Sandboxes if unconfigured.
* **Email Preview Generation:** Generates web mailbox links on demand for real-time visualization of HTML bodies and attached PDFs.

---

## 📐 Biomechanical Telemetry Standards
Our analytical models compile deviations based on the following targets:
* **Fast Bowling:**
  * Elbow Flexion limit: `< 15 degrees` (ICC Legal Chucking Regulation)
  * Front Knee Bracing angle target: `160 - 180 degrees`
  * Torso Lateral Flexion target: `20 - 30 degrees`
* **Batting:**
  * Leading Elbow Angle target: `65 - 100 degrees`
  * Front Knee Stride Flex target: `115 - 145 degrees`

* **Latest Sync:** June 1, 2026
