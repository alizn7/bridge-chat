import Scene from './Scene';

export default function SceneCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-[#0b3741] px-3 py-6 text-ink sm:px-4 sm:py-8">
      <Scene />
      <main className="relative w-full max-w-[480px] animate-rise rounded-[34px] bg-panel px-6 py-9 shadow-[0_24px_70px_rgb(4_26_31/.45)] sm:px-[42px] sm:py-10">
        {children}
      </main>
    </div>
  );
}
