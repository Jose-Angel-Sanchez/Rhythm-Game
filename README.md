# 🎵 Rhythm Circles Documentation

---

![Rhythm Circles Banner](assets/banner.png)

## 🚀 Overview
**Rhythm Circles** is an interactive web-based game that blends engaging gameplay with a musical rhythm theme. Players click on circles that appear in sync with the beat to score points, and upon reaching certain milestones, a special event is triggered.

---

## 📁 Project Structure

| File/Folder           | Description                                                                 |
|-----------------------|-----------------------------------------------------------------------------|
| `index.html`          | Main HTML entry point. Links CSS, JS, and audio assets.                     |
| `src/style.css`       | All game styles: layout, buttons, overlays, and custom alerts.              |
| `src/game.js`         | Game logic: canvas setup, circle spawning, scoring, events, and alerts.     |
| `assets/music.mp3`   | Game music (see copyright notice below).                                    |

---

## 🛠️ Setup Instructions

1. **Clone the repository**  
    ```bash
    git clone https://github.com/yourusername/rhythm-circles.git
    cd rhythm-circles
    ```
2. **Install dependencies** (if any; for pure HTML/JS/CSS, skip this step).
3. **Open the game**  
    Double-click `index.html` or open it in your favorite browser.
4. **Check assets**  
    Ensure all files in the `assets/` and `src/` folders are present and correctly linked.

---

## 🎮 How to Play

- **Click** on the circles that appear in time with the rhythm to score points.
- **Reach 10 points** to advance to the next level.
- **At 25 points**, a special event is triggered.
- **Respond** to the event by clicking "Yes" or "No".  
  - If "Yes", a custom alert with a music-themed background will celebrate your achievement!

---

## 🧪 Testing

- **Manual Testing:**  
  - Open `index.html` in your browser.
  - Play through the game, ensuring circles spawn, scoring works, and the special event triggers at 25 points.
  - Test both "Yes" and "No" responses to the event.
- **Automated Testing:**  
  - *(Optional)* Add unit tests for game logic using [Jest](https://jestjs.io/) or similar frameworks.
  - Example:
     ```bash
     npm install
     npm test
     ```

---

## ⚠️ Music Copyright Notice

> **Alert:**  
> The music file `assets/music.mp3` is **copyrighted by [suno.ai](https://suno.ai/)** free only without payments and by my account .  
> It is provided for demonstration and personal use only.  
> **Do not redistribute or use the music in commercial projects without permission.**

---

## 🎨 Custom Alert

When the player responds "Yes" to the special event, a custom alert appears with a music-themed background, celebrating the player's achievement.

---

## 📄 License

This project is licensed under the **Creative Commons Attribution-NonCommercial 4.0 International (CC BY-NC 4.0)** license.

This license allows others to use, share, remix, and adapt the code and assets for non-commercial purposes, as long as appropriate credit is given. Commercial use is not permitted.

For more information, see [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).  
For full license terms, see [LICENSE.txt](LICENSE.txt).

**Note:**  
This license applies to this code and assets, except for `assets/music.mp3`, which is subject to Suno.ai’s terms and may only be used for non-commercial, personal, or demonstration purposes.

**Enjoy the game!**

---

*Made with ❤️ by JACS for rhythm and code!*