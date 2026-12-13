# 🚨 Nepal Apatkalin Suchana (नेपाल आपतकालीन सूचना)
 
**A web application that announces disaster alerts out loud, so warnings are never missed, and guides people to the nearest safe place.**
 
---
 
## 📌 The Problem
 
Nepal's government has an SMS-based disaster alert system, but its effectiveness is limited because many people either don't notice the alerts or ignore them. This communication gap can delay evacuation and emergency response, increasing the risk of preventable loss of life during floods, landslides, and other climate-related hazards.
 
**Real example:** During the August 2026 Bhotekoshi floods, some residents treated emergency SMS notifications like ordinary weather updates. A researcher reported that around half of the 30 residents interviewed only checked their warning messages after the flood had passed, and some did not understand how urgently they needed to evacuate.
 
## 💡 Our Solution
 
**Nepal Apatkalin Suchana** is a web app that **verbally announces** disaster alerts, so people are notified immediately even if they never read their SMS. It also provides **location-based evacuation guidance** to help users find the nearest safe places and the safest routes.
 
### How we address each challenge
 
| Challenge | Our approach |
|-----------|--------------|
| **People ignore or don't notice alerts.** Text messages get treated like ordinary updates. | The app **verbally announces** the upcoming disaster instead of relying on users reading text, so the warning isn't neglected. |
| **Limited siren coverage.** Many flood-prone communities still depend on volunteers, neighbours, and local authorities to spread warnings. | The app plays a **loud, audible siren** to alert the user as soon as possible, so the message can't be ignored. |
| **Lack of clear evacuation guidance.** Warnings often don't say which areas are safe, where evacuation centres are, or which routes to take. | The app gives **location-based guidance**, identifying nearby designated safe places and suggesting safer routes so people can evacuate faster and with less confusion. |
 
---
 
## ✨ Features
 
- 📍 **GPS system:** detects the user's location to find nearby safe places and evacuation routes
- 🌊 **Water level data:** shows river water level information
- 🔊 **Speaker notification:** spoken alerts with a loud siren for incoming disasters
 
---
 
## 🛠️ Technologies Used
 
| Purpose | Tools |
|---------|-------|
| Code | Claude, Emergent |
| Prompts and language refinement | ChatGPT |
| Images | Google |
| Data | Department of Hydrology and Meteorology (DHM), Nepal |
 
---
 
## 🚀 Getting Started
 
> Replace the commands below with the ones that match your actual project setup.
 
```bash
# Clone the repository
git clone https://github.com/<your-username>/nepal-apatkalin-suchana.git
cd nepal-apatkalin-suchana
 
# Install dependencies
npm install
 
# Start the app
npm start
```
 
Then open `http://localhost:3000` in your browser.
 
**Note:** For spoken alerts and location features to work, allow **location access** and **sound/audio** permissions in your browser, and keep the page open so announcements can play.
 
---
 
## 📱 Usage
 
1. Open the web app on your phone or computer.
2. Allow location access when prompted.
3. View the current water level data for your area.
4. When a disaster alert is issued, the app plays the siren and announces the warning aloud.
5. Follow the on-screen guidance to the nearest safe place using the suggested route.
 
---
 
## 🗺️ Future Improvements
 
- Support for more local languages in voice announcements
- Offline mode for areas with weak connectivity
- Direct integration with the government SMS alert system
- Alerts for more hazards, such as landslides and heavy rainfall
- Push notifications and a mobile app version
 
---
 
## 👥 Team
 
| Name |
|------|
| Sahana Guragain |
| Kinshu Shrestha |
| Anushree Chalise |
| Karvika Regmi |
 
---
 
## ⚠️ Disclaimer
 
This project is a prototype built to improve how disaster warnings reach people. It is meant to **supplement**, not replace, official warnings from the Government of Nepal, DHM, and local disaster management authorities. Always follow instructions from official sources during an emergency.
 
---
 
## 📜 License
 
This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
 
---
 
*Built to help Nepali communities hear the warning in time and reach safety. 🇳🇵*
 
