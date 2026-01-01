/**
 * music.js
 * Simple background audio handler
 * Behavior: Plays ONLY when manually toggled.
 */

var m_audio = null;
var m_isPlaying = false;

function initMusic(filePath) {
    m_audio = new Audio(filePath);
    m_audio.loop = true;  // Loop forever
    m_audio.volume = 0.5; // 50% volume

    console.log("Music Initialized. Press 'M' to play.");
}

function toggleMusic() {
    if (!m_audio) return;

    if (m_audio.paused) {

        m_audio.play().then(() => {
            m_isPlaying = true;
            console.log("Music Playing");
        }).catch(e => console.log("Audio Error: " + e));
    } else {
        m_audio.pause();
        m_isPlaying = false;
        console.log("Music Paused");
    }
}
