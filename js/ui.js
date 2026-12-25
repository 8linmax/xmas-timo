/**
 * 界面：加载遮罩、上传按钮、首次引导、保存图片、快捷键、状态条。
 */
import { STATE } from './config.js';
import { particleSystem } from './particle.js';
import { handleImageUpload } from './photos.js';
import { saveImage } from './capture.js';
import { isDemoMode } from './demo.js';

const SEEN_KEY = 'grand-luxury-tree:onboarded';

let statusEl = null;
let debugEl = null;
let onboardingEl = null;

export function initUI() {
    statusEl = document.getElementById('status-info');
    debugEl = document.getElementById('debug-info');
    onboardingEl = document.getElementById('onboarding');

    document.getElementById('file-input').addEventListener('change', handleImageUpload);
    document.getElementById('folder-input').addEventListener('change', handleImageUpload);
    document.getElementById('save-btn').addEventListener('click', onSave);
    document.getElementById('help-btn').addEventListener('click', () => toggleOnboarding(true));
    document.getElementById('onboarding-close').addEventListener('click', () => toggleOnboarding(false));

    window.addEventListener('keydown', onKeyDown);

    // 粗指针（手机 / 平板）打开触屏模式：显示底部按钮，隐藏键盘提示
    if (window.matchMedia?.('(pointer: coarse)').matches) {
        document.body.classList.add('touch');
        initTouchControls();
    }

    if (!isDemoMode() && !hasSeenOnboarding()) toggleOnboarding(true);
}

/* ---------- 触屏控制 ---------- */

function initTouchControls() {
    const bar = document.getElementById('touch-bar');
    if (!bar) return;

    bar.addEventListener('click', (e) => {
        if (!(e.target instanceof Element)) return;
        const btn = e.target.closest('.touch-btn');
        if (!btn) return;
        e.preventDefault();

        if (btn.id === 'touch-tree') setMode('TREE');
        else if (btn.id === 'touch-scatter') setMode('SCATTER');
        else if (btn.id === 'touch-focus') setMode('FOCUS');
        else if (btn.id === 'touch-hide') document.body.classList.add('ui-hidden-all');

        markActive();

        // 点完别把焦点留在按钮上，不然拖动画面会误触
        btn.blur();
    });

    // 界面藏起来以后，点一下画面就能把它叫回来（手机上没法按 H）
    window.addEventListener(
        'pointerdown',
        () => {
            if (document.body.classList.contains('ui-hidden-all')) {
                document.body.classList.remove('ui-hidden-all');
                markActive();
            }
        },
        { capture: true, passive: true }
    );

    markActive();
}

function setMode(mode) {
    STATE.manualOverrideUntil = performance.now() + 6000;
    STATE.focusTarget = null;
    if (mode === 'FOCUS') {
        const photos = particleSystem.filter((p) => p.type === 'PHOTO');
        if (!photos.length) {
            setStatus('还没有照片，先点右上角选几张');
            return;
        }
        // 轮着来：连点两次能看到不同的照片
        STATE.focusIndex = (STATE.focusIndex + 1) % photos.length;
        STATE.focusTarget = photos[STATE.focusIndex].mesh;
    }
    STATE.mode = mode;
}

export function markActive() {
    const bar = document.getElementById('touch-bar');
    if (!bar) return;
    for (const btn of bar.querySelectorAll('.touch-btn[data-mode]')) {
        btn.classList.toggle('active', btn.dataset.mode === STATE.mode);
    }
}

/* ---------- 首次引导 ---------- */

function hasSeenOnboarding() {
    // 隐私模式下 localStorage 会直接抛异常，读不到就当没看过，无伤大雅
    try {
        return localStorage.getItem(SEEN_KEY) === '1';
    } catch {
        return false;
    }
}

function toggleOnboarding(show) {
    if (!onboardingEl) return;
    onboardingEl.hidden = !show;

    if (show) return;
    try {
        localStorage.setItem(SEEN_KEY, '1');
    } catch {
        // 存不下就算了，下次再弹一遍也不是什么大问题
    }
}

/* ---------- 保存图片 ---------- */

async function onSave(e) {
    const btn = e.currentTarget;
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Saving…';

    try {
        const ok = await saveImage();
        btn.textContent = ok ? 'Saved' : 'Failed';
    } catch (err) {
        console.error('[tree] 保存图片失败', err);
        btn.textContent = 'Failed';
    }

    setTimeout(() => {
        btn.textContent = label;
        btn.disabled = false;
    }, 1600);
}

/* ---------- 快捷键 ---------- */

function onKeyDown(e) {
    // 在输入框里打字时不触发快捷键
    if (e.target instanceof HTMLInputElement) return;
    // 放过一切组合键：Cmd/Ctrl+S 是「保存网页」，不该把树炸开；
    // Cmd+H 是 macOS 的隐藏窗口，Ctrl+D 是加书签，都不该被我们截胡。
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // 演示模式接管了形态切换，按键掺和进来只会打架
    if (isDemoMode()) return;

    if (e.key === 'Escape') {
        toggleOnboarding(false);
        return;
    }

    switch (e.key.toLowerCase()) {
        case 'h':
            // 隐藏全部 UI，方便截图 / 录屏当壁纸
            document.body.classList.toggle('ui-hidden-all');
            break;
        case 'd':
            // 手势调试数值默认藏起来，需要调阈值时按 D 打开
            document.body.classList.toggle('debug-visible');
            break;
        case 't':
            STATE.mode = 'TREE';
            STATE.focusTarget = null;
            STATE.manualOverrideUntil = performance.now() + 6000;
            break;
        case 's':
            STATE.mode = 'SCATTER';
            STATE.focusTarget = null;
            STATE.manualOverrideUntil = performance.now() + 6000;
            break;
    }
}

/* ---------- 状态显示 ---------- */

/** 面向用户的一行提示。 */
export function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
}

/** 手势原始数值，只有按过 D 才可见。 */
export function setDebug(text) {
    if (debugEl) debugEl.textContent = text;
}

export function hideLoader() {
    const loader = document.getElementById('loader');
    if (!loader) return;
    loader.style.opacity = '0';
    setTimeout(() => loader.remove(), 800);
}
