// From Uiverse.io by vinodjangid07 - https://uiverse.io/vinodjangid07/afraid-falcon-17
// MIT License, Copyright (c) vinodjangid07 (Vinod Jangid)
interface BackToTopButtonProps {
  onClick: () => void;
}

export function BackToTopButton({ onClick }: BackToTopButtonProps) {
  return (
    <button
      type="button"
      className="backtop-btn"
      onClick={onClick}
      aria-label="回到顶部"
      title="回到顶部"
    >
      <svg className="backtop-icon" viewBox="0 0 384 512" aria-hidden="true">
        <path d="M214.6 41.4c-12.5-12.5-32.8-12.5-45.3 0l-160 160c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L160 141.2V448c0 17.7 14.3 32 32 32s32-14.3 32-32V141.2L329.4 246.6c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-160-160z" />
      </svg>
    </button>
  );
}
