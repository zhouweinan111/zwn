import { Suspense, useState, useRef, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useProgress, Html } from '@react-three/drei';
import BookShelf from '../components/BookShelf';
import FlipBook from '../components/FlipBook';
import { useSemester } from '../contexts/SemesterContext';
import * as THREE from 'three';

const PAGES = [
  { id: 'dashboard', label: '班级概览', icon: '🏠', color: '#6366f1' },
  { id: 'students', label: '学生档案', icon: '👦', color: '#10b981' },
  { id: 'class-info', label: '班级信息', icon: '🏫', color: '#f59e0b' },
  { id: 'events', label: '事件记录', icon: '📝', color: '#ef4444' },
  { id: 'comments', label: '智慧评语', icon: '✍️', color: '#8b5cf6' },
  { id: 'communication', label: '家校沟通', icon: '💬', color: '#06b6d4' },
  { id: 'activities', label: '活动设计', icon: '🎯', color: '#f97316' },
  { id: 'mediation', label: '矛盾调解', icon: '⚖️', color: '#ec4899' },
  { id: 'treehole', label: '情绪树洞', icon: '🌳', color: '#22c55e' },
  { id: 'observations', label: '心理观察', icon: '🔍', color: '#3b82f6' },
  { id: 'report', label: '学期报告', icon: '📊', color: '#64748b' },
];

// 加载进度
function Loader() {
  const { progress } = useProgress();
  return (
    <Html center>
      <div className="text-center">
        <div className="text-2xl font-bold text-[#2C3E50] mb-2">加载中...</div>
        <div className="w-48 h-2 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#C0392B] transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="text-sm text-gray-500 mt-1">{progress.toFixed(0)}%</div>
      </div>
    </Html>
  );
}

// 3D场景内容
function Scene({ isBookOpen, currentPage }: { isBookOpen: boolean; currentPage: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const { mouse } = useThree();

  // Parallax效果：鼠标移动时轻微旋转整个场景
  useFrame(() => {
    if (!groupRef.current) return;
    const targetRotationY = mouse.x * 0.1;
    const targetRotationX = mouse.y * -0.05;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotationY, 0.05);
    groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotationX, 0.05);
  });

  return (
    <>
      {/* 环境光 */}
      <ambientLight intensity={0.6} color="#FFF8E7" />
      {/* 主点光源 */}
      <pointLight position={[10, 10, 10]} intensity={1.5} color="#FFF5E0" />
      {/* 补光 */}
      <pointLight position={[-10, -5, -10]} intensity={0.8} color="#E8E4DF" />
      {/* 背光 */}
      <pointLight position={[0, 0, -15]} intensity={0.5} color="#FAFAF7" />

      <group ref={groupRef}>
        {/* 书架 */}
        <BookShelf />

        {/* 书籍（仅当打开时显示） */}
        {isBookOpen && (
          <FlipBook isOpen={isBookOpen} initialPage={currentPage} />
        )}
      </group>
    </>
  );
}

// 底部导航点
function NavDots({ currentPage, onPageChange }: { currentPage: number; onPageChange: (page: number) => void }) {
  return (
    <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 flex items-center gap-3 z-50">
      {PAGES.map((page, index) => (
        <button
          key={page.id}
          onClick={() => onPageChange(index)}
          className="relative group"
          title={page.label}
        >
          <div
            className={`rounded-full transition-all duration-300 ${
              currentPage === index
                ? 'w-4 h-4 animate-pulse'
                : 'w-3 h-3'
            }`}
            style={{
              backgroundColor: page.color,
              transform: currentPage === index ? 'scale(1.3)' : 'scale(1)',
              boxShadow: currentPage === index ? `0 0 12px ${page.color}60` : 'none',
            }}
          />
          <span className="absolute -top-8 left-1/2 transform -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity text-xs whitespace-nowrap bg-white px-2 py-1 rounded shadow text-gray-700">
            {page.label}
          </span>
        </button>
      ))}
    </div>
  );
}

// 开场标题
function OpeningTitle({ onEnter }: { onEnter: () => void }) {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center z-50 bg-[#FAFAF7]">
      <h1 className="text-4xl font-bold text-[#2C3E50] mb-4" style={{ fontFamily: 'Noto Serif SC, serif' }}>
        瀛怀朝夕
      </h1>
      <p className="text-lg text-[#546E7A] mb-8">瀛怀纳山海，朝夕伴师行</p>
      <button
        onClick={onEnter}
        className="px-8 py-3 bg-[#2C3E50] text-white rounded-lg hover:bg-[#546E7A] transition-colors text-lg"
        style={{ fontFamily: 'Noto Sans SC, sans-serif' }}
      >
        点击打开书籍 📖
      </button>
    </div>
  );
}

// 3D Canvas包装器
function SceneCanvas({ isBookOpen, currentPage }: { isBookOpen: boolean; currentPage: number }) {
  return (
    <Canvas
      camera={{ position: [0, 0, 12], fov: 50 }}
      className="w-full h-full"
      gl={{ antialias: true, alpha: true }}
    >
      <Suspense fallback={<Loader />}>
        <Scene isBookOpen={isBookOpen} currentPage={currentPage} />
      </Suspense>
    </Canvas>
  );
}

export default function HomePage() {
  const { currentSemester, semesters } = useSemester();
  const [isBookOpen, setIsBookOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);

  // 默认选中当前学期
  useEffect(() => {
    if (currentSemester) {
      const index = semesters.findIndex(s => s.id === currentSemester.id);
      if (index !== -1) {
        setCurrentPage(Math.min(index, PAGES.length - 1));
      }
    }
  }, [currentSemester, semesters]);

  return (
    <div className="w-full h-screen bg-[#FAFAF7] relative overflow-hidden">
      {/* 开场标题（未打开书籍时） */}
      {!isBookOpen && <OpeningTitle onEnter={() => setIsBookOpen(true)} />}

      {/* 3D Canvas */}
      <div className={`w-full h-full transition-opacity duration-700 ${isBookOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <SceneCanvas isBookOpen={isBookOpen} currentPage={currentPage} />
      </div>

      {/* 底部导航（打开书籍后显示） */}
      {isBookOpen && (
        <>
          <NavDots currentPage={currentPage} onPageChange={setCurrentPage} />

          {/* 返回按钮 */}
          <button
            onClick={() => setIsBookOpen(false)}
            className="fixed top-6 right-6 px-4 py-2 bg-white rounded-lg shadow border border-gray-200 text-[#546E7A] hover:bg-gray-50 transition-colors z-50"
            style={{ fontFamily: 'Noto Sans SC, sans-serif' }}
          >
            ← 返回书架
          </button>
        </>
      )}
    </div>
  );
}