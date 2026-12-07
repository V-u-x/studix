(function () {
    const TRACK_FILES = {
        nhacsanh1: 'nhacsanh1.mp3',
        nhacgame1: 'nhacgame1.mp3',
        nhacgame2: 'nhacgame2.mp3',
        nhacgame3: 'nhacgame3.mp3',
        nhacgame4: 'nhacgame4.mp3',
        nhacgame5: 'nhacgame5.mp3',
    };

    const STATE_KEY = 'studix_bgm_state';
    const bgmPlayers = {};
    let sfxCorrect = null;
    let sfxWrong = null;

    let isMuted = localStorage.getItem('studix_sound_muted') === '1';
    const savedVol = parseFloat(localStorage.getItem('studix_sound_volume'));
    let masterVolume = Number.isFinite(savedVol) ? Math.min(1, Math.max(0, savedVol)) : 0.6;

    let currentTrackKey = null;
    let muteBtn = null;
    let sliderEl = null;
    let pctLabelEl = null;
    let containerEl = null;

    function getOrCreateBgm(trackKey) {
        if (!trackKey || !TRACK_FILES[trackKey]) return null;
        if (!bgmPlayers[trackKey]) {
            const audio = new Audio(TRACK_FILES[trackKey]);
            audio.loop = true;
            audio.preload = 'auto';
            audio.addEventListener('timeupdate', () => {
                if (currentTrackKey === trackKey && !audio.paused) {
                    saveBgmState();
                }
            });
            bgmPlayers[trackKey] = audio;
        }
        return bgmPlayers[trackKey];
    }

    function ensureSfxLoaded() {
        if (!sfxCorrect) {
            sfxCorrect = new Audio('dung.mp3');
            sfxCorrect.preload = 'auto';
        }
        if (!sfxWrong) {
            sfxWrong = new Audio('sai.mp3');
            sfxWrong.preload = 'auto';
        }
        applyVolumes();
    }

    // Chỉ tải ngầm 2 file hiệu ứng ngắn sau khi trang đã tải xong 2 giây
    window.addEventListener('load', () => {
        setTimeout(ensureSfxLoaded, 2000);
    });

    function saveBgmState() {
        const player = currentTrackKey ? bgmPlayers[currentTrackKey] : null;
        if (!player) return;
        try {
            sessionStorage.setItem(STATE_KEY, JSON.stringify({
                track: currentTrackKey,
                time: player.currentTime || 0,
                ts: Date.now(),
                paused: player.paused
            }));
        } catch (e) {}
    }

    function getSavedResumeTime(trackKey) {
        try {
            const raw = sessionStorage.getItem(STATE_KEY);
            if (!raw) return 0;
            const data = JSON.parse(raw);
            if (!data || data.track !== trackKey) return 0;

            let targetTime = Number(data.time) || 0;
            if (!data.paused && data.ts) {
                const gapSec = (Date.now() - Number(data.ts)) / 1000;
                if (gapSec > 0 && gapSec < 5) {
                    targetTime += gapSec;
                }
            }
            return Math.max(0, targetTime);
        } catch (e) {
            return 0;
        }
    }

    window.addEventListener('pagehide', saveBgmState);
    window.addEventListener('beforeunload', saveBgmState);

    function applyVolumes() {
        const effectiveVol = isMuted ? 0 : masterVolume;
        const bgmVol = Math.min(1, effectiveVol * 0.75);
        const sfxVol = Math.min(1, effectiveVol * 1.1);

        Object.values(bgmPlayers).forEach((a) => {
            a.volume = bgmVol;
        });
        if (sfxCorrect) sfxCorrect.volume = sfxVol;
        if (sfxWrong) sfxWrong.volume = sfxVol;
    }

    function updateControlUI() {
        if (!muteBtn) return;
        const effectivelySilent = isMuted || masterVolume <= 0;
        muteBtn.textContent = effectivelySilent ? '🔇' : (masterVolume < 0.45 ? '🔉' : '🔊');
        muteBtn.title = effectivelySilent ? 'Bật âm thanh' : 'Tắt âm thanh';

        if (sliderEl) {
            sliderEl.value = Math.round((isMuted ? 0 : masterVolume) * 100);
        }
        if (pctLabelEl) {
            pctLabelEl.textContent = `${Math.round((isMuted ? 0 : masterVolume) * 100)}%`;
        }
        if (containerEl) {
            containerEl.style.borderColor = effectivelySilent ? '#94a3b8' : '#0284c7';
            containerEl.style.opacity = effectivelySilent ? '0.88' : '1';
        }
    }

    function setVolume(newVol) {
        masterVolume = Math.min(1, Math.max(0, Math.round(newVol * 100) / 100));
        localStorage.setItem('studix_sound_volume', String(masterVolume));

        if (masterVolume > 0 && isMuted) {
            isMuted = false;
            localStorage.setItem('studix_sound_muted', '0');
        } else if (masterVolume === 0 && !isMuted) {
            isMuted = true;
            localStorage.setItem('studix_sound_muted', '1');
        }

        applyVolumes();
        updateControlUI();

        const currentPlayer = currentTrackKey ? getOrCreateBgm(currentTrackKey) : null;
        if (!isMuted && currentPlayer && currentPlayer.paused) {
            currentPlayer.play().catch(() => {});
        } else if (isMuted) {
            Object.values(bgmPlayers).forEach((a) => a.pause());
            saveBgmState();
        }
    }

    function createAudioControlBar() {
        if (document.getElementById('globalSoundControlBar')) return;

        const bar = document.createElement('div');
        bar.id = 'globalSoundControlBar';
        Object.assign(bar.style, {
            position: 'fixed',
            right: '14px',
            bottom: '14px',
            zIndex: '9999',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 12px',
            borderRadius: '24px',
            background: 'rgba(255, 255, 255, 0.96)',
            border: '2px solid #0284c7',
            boxShadow: '0 4px 14px rgba(0,0,0,0.22)',
            fontFamily: "'Segoe UI', Arial, sans-serif",
            fontSize: '13px',
            color: '#0369a1'
        });

        const btnMute = document.createElement('button');
        btnMute.type = 'button';
        Object.assign(btnMute.style, {
            border: 'none',
            background: 'transparent',
            fontSize: '17px',
            cursor: 'pointer',
            padding: '0 2px',
            lineHeight: '1'
        });
        btnMute.addEventListener('click', (e) => {
            e.stopPropagation();
            isMuted = !isMuted;
            if (!isMuted && masterVolume === 0) {
                masterVolume = 0.5;
                localStorage.setItem('studix_sound_volume', '0.5');
            }
            localStorage.setItem('studix_sound_muted', isMuted ? '1' : '0');
            applyVolumes();
            updateControlUI();

            const currentPlayer = currentTrackKey ? getOrCreateBgm(currentTrackKey) : null;
            if (isMuted) {
                Object.values(bgmPlayers).forEach((a) => a.pause());
                saveBgmState();
            } else if (currentPlayer) {
                currentPlayer.play().catch(() => {});
            }
        });

        const btnDown = document.createElement('button');
        btnDown.type = 'button';
        btnDown.textContent = '−';
        btnDown.title = 'Giảm âm lượng';
        Object.assign(btnDown.style, {
            width: '22px',
            height: '22px',
            borderRadius: '50%',
            border: '1.5px solid #bae6fd',
            background: '#f0f9ff',
            color: '#0369a1',
            fontWeight: 'bold',
            fontSize: '14px',
            cursor: 'pointer',
            lineHeight: '1'
        });
        btnDown.addEventListener('click', (e) => {
            e.stopPropagation();
            setVolume((isMuted ? 0 : masterVolume) - 0.1);
        });

        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = '0';
        slider.max = '100';
        slider.step = '5';
        slider.title = 'Kéo chỉnh âm lượng';
        Object.assign(slider.style, {
            width: '72px',
            cursor: 'pointer',
            accentColor: '#0284c7'
        });
        slider.addEventListener('input', (e) => {
            e.stopPropagation();
            setVolume(Number(slider.value) / 100);
        });
        slider.addEventListener('pointerdown', (e) => e.stopPropagation());

        const btnUp = document.createElement('button');
        btnUp.type = 'button';
        btnUp.textContent = '+';
        btnUp.title = 'Tăng âm lượng';
        Object.assign(btnUp.style, {
            width: '22px',
            height: '22px',
            borderRadius: '50%',
            border: '1.5px solid #bae6fd',
            background: '#f0f9ff',
            color: '#0369a1',
            fontWeight: 'bold',
            fontSize: '14px',
            cursor: 'pointer',
            lineHeight: '1'
        });
        btnUp.addEventListener('click', (e) => {
            e.stopPropagation();
            setVolume((isMuted ? 0 : masterVolume) + 0.1);
        });

        const pct = document.createElement('span');
        Object.assign(pct.style, {
            minWidth: '34px',
            textAlign: 'right',
            fontWeight: '700',
            fontSize: '12px',
            color: '#0369a1'
        });

        bar.append(btnMute, btnDown, slider, btnUp, pct);
        document.body.appendChild(bar);

        containerEl = bar;
        muteBtn = btnMute;
        sliderEl = slider;
        pctLabelEl = pct;

        applyVolumes();
        updateControlUI();
    }

    function tryResumeCurrentBgm() {
        if (isMuted || masterVolume <= 0 || !currentTrackKey) return;
        const player = getOrCreateBgm(currentTrackKey);
        if (player && player.paused) {
            player.play().catch(() => {});
        }
    }

    ['pointerdown', 'keydown'].forEach((evt) => {
        document.addEventListener(evt, tryResumeCurrentBgm, { passive: true });
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', createAudioControlBar);
    } else {
        createAudioControlBar();
    }

    window.GameSound = {
        playBgm(trackKey) {
            const isSameTrack = currentTrackKey === trackKey;
            currentTrackKey = trackKey;

            Object.keys(bgmPlayers).forEach((key) => {
                if (key !== trackKey) {
                    bgmPlayers[key].pause();
                    bgmPlayers[key].currentTime = 0;
                }
            });

            const target = getOrCreateBgm(trackKey);
            applyVolumes();
            if (!target) return;

            const resumeAt = isSameTrack ? target.currentTime : getSavedResumeTime(trackKey);

            const seekToResume = () => {
                if (resumeAt > 0) {
                    const dur = target.duration;
                    target.currentTime = (Number.isFinite(dur) && dur > 0) ? (resumeAt % dur) : resumeAt;
                }
            };

            if (target.readyState >= 1) {
                seekToResume();
            } else {
                target.addEventListener('loadedmetadata', seekToResume, { once: true });
            }

            if (isMuted || masterVolume <= 0) {
                saveBgmState();
                return;
            }

            if (target.paused) {
                target.play().then(saveBgmState).catch(() => {});
            }
        },
        stopBgm() {
            currentTrackKey = null;
            try {
                sessionStorage.removeItem(STATE_KEY);
            } catch (e) {}
            Object.values(bgmPlayers).forEach((a) => {
                a.pause();
                a.currentTime = 0;
            });
        },
        playCorrect() {
            if (isMuted || masterVolume <= 0) return;
            ensureSfxLoaded();
            sfxCorrect.currentTime = 0;
            sfxCorrect.play().catch(() => {});
        },
        playWrong() {
            if (isMuted || masterVolume <= 0) return;
            ensureSfxLoaded();
            sfxWrong.currentTime = 0;
            sfxWrong.play().catch(() => {});
        }
    };
})();