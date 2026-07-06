'use client';

interface Props {
  className?: string;
}

export function VideoSection({ className }: Props) {
  return (
    <section className={`home-video ${className ?? ''}`.trim()}>
      <div className="home-video-inner">
        <h2 className="home-video-title">看看它是怎么工作的</h2>
        <p className="home-video-sub">从一句话提示词到完整设计稿，全流程演示。</p>
        <div className="home-video-player">
          <video
            className="home-video-el"
            controls
            playsInline
            preload="metadata"
            poster="/og-image.png"
          >
            <source src="/taolong.mp4" type="video/mp4" />
            您的浏览器不支持视频播放，请升级到最新版本。
          </video>
        </div>
      </div>
    </section>
  );
}
