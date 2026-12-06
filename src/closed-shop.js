import './closed-shop.css';

// Shared storefront for service-unavailable responses. No backend details are shown.
export function closedShopNotice() {
  return `<div class="paper-room-closed" role="status">
    <div class="closed-storefront" aria-hidden="true">
      <div class="closed-store-fascia"><span>paper room.</span><span lang="ja">文具室</span></div>
      <div class="closed-doorway">
        <div class="closed-door closed-door-left"><i class="closed-door-window"></i><i class="closed-door-rail"></i><i class="closed-door-handle"></i></div>
        <div class="closed-door closed-door-right"><i class="closed-door-window"></i><i class="closed-door-rail"></i><i class="closed-door-handle"></i></div>
        <div class="closed-hanging-sign"><svg class="closed-sign-cord" viewBox="0 0 320 64" preserveAspectRatio="none" fill="none"><path d="M8 62 L160 4 L312 62" stroke="#594b3b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="160" cy="4" r="3" fill="#594b3b"/></svg><span lang="ja">お休み中</span><strong>CLOSED</strong></div>
        <div class="closed-lock-bar"></div>
        <svg class="closed-padlock" viewBox="0 0 36 44" fill="none"><path d="M9 19V12a9 9 0 0 1 18 0v7" stroke="#514738" stroke-width="4"/><rect x="3" y="17" width="30" height="24" rx="4" fill="#c9a15e" stroke="#514738" stroke-width="2"/><circle cx="18" cy="27" r="3" fill="#514738"/><path d="M18 28v6" stroke="#514738" stroke-width="3"/></svg>
      </div>
      <div class="closed-store-step"></div>
    </div>
    <div class="closed-message">
      <h2 class="closed-title">Paper Room is closed<br>at the moment.</h2>
      <p class="closed-copy">Please come back a little later.<br>We’ll keep your place on the shelf.</p>
    </div>
  </div>`;
}
