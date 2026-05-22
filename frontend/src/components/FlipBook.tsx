import { useRef, useState, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Text, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useNavigate } from 'react-router-dom';

// 页面配置：每个功能模块的信息
const PAGES = [
  { id: 'dashboard', label: '班级概览', icon: '🏠', route: '/', color: '#6366f1' },
  { id: 'students', label: '学生档案', icon: '👦', route: '/students', color: '#10b981' },
  { id: 'class-info', label: '班级信息', icon: '🏫', route: '/class-info', color: '#f59e0b' },
  { id: 'events', label: '事件记录', icon: '📝', route: '/events', color: '#ef4444' },
  { id: 'comments', label: '智慧评语', icon: '✍️', route: '/comments', color: '#8b5cf6' },
  { id: 'communication', label: '家校沟通', icon: '💬', route: '/communication', color: '#06b6d4' },
  { id: 'activities', label: '活动设计', icon: '🎯', route: '/activities', color: '#f97316' },
  { id: 'mediation', label: '矛盾调解', icon: '⚖️', route: '/mediation', color: '#ec4899' },
  { id: 'treehole', label: '情绪树洞', icon: '🌳', route: '/treehole', color: '#22c55e' },
  { id: 'observations', label: '心理观察', icon: '🔍', route: '/observations', color: '#3b82f6' },
  { id: 'report', label: '学期报告', icon: '📊', route: '/report', color: '#64748b' },
];

interface PageMeshProps {
  page: typeof PAGES[0];
  position: [number, number, number];
  rotation: [number, number, number];
  isOpen: boolean;
  onClick: () => void;
}

function PageMesh({ page, position, rotation, isOpen, onClick }: PageMeshProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const targetRotation = useRef(rotation[0]);
  const currentRotation = useRef(rotation[0]);

  useEffect(() => {
    targetRotation.current = isOpen ? rotation[0] : rotation[0];
  }, [isOpen, rotation]);

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    const diff = targetRotation.current - currentRotation.current;
    if (Math.abs(diff) > 0.001) {
      currentRotation.current += diff * delta * 5;
      meshRef.current.rotation.x = currentRotation.current;
    }
  });

  return (
    <mesh
      ref={meshRef}
      position={position}
      rotation={rotation}
      onClick={onClick}
    >
      <RoundedBox args={[4, 5.5, 0.08]} radius={0.05} smoothness={4}>
        <meshStandardMaterial color="#FFFFF8" roughness={0.4} />
      </RoundedBox>
      {/* 页面装饰边框 */}
      <mesh position={[0, 0, 0.045]}>
        <planeGeometry args={[3.8, 5.3]} />
        <meshStandardMaterial color="#FAFAF7" roughness={0.5} />
      </mesh>
      {/* 页面顶部装饰线 */}
      <mesh position={[0, 2.5, 0.05]}>
        <boxGeometry args={[3.6, 0.02, 0.01]} />
        <meshStandardMaterial color="#E8E4DF" />
      </mesh>
      {/* 模块图标 */}
      <Text
        position={[-1.3, 1.8, 0.06]}
        fontSize={0.5}
        color={page.color}
        anchorX="center"
      >
        {page.icon}
      </Text>
      {/* 模块名称 */}
      <Text
        position={[-1.3, 0.8, 0.06]}
        fontSize={0.25}
        color="#2C3E50"
        anchorX="center"
        maxWidth={2}
      >
        {page.label}
      </Text>
    </mesh>
  );
}

interface FlipBookProps {
  isOpen: boolean;
  initialPage?: number;
  onPageChange?: (page: number) => void;
}

export default function FlipBook({ isOpen, initialPage = 0, onPageChange }: FlipBookProps) {
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [isAnimating, setIsAnimating] = useState(false);
  const navigate = useNavigate();
  const bookRef = useRef<THREE.Group>(null);
  const { camera: cam } = useThree();

  // 处理翻页动画
  const handlePageFlip = (direction: 'next' | 'prev') => {
    if (isAnimating) return;

    const newPage = direction === 'next'
      ? Math.min(currentPage + 1, PAGES.length - 1)
      : Math.max(currentPage - 1, 0);

    if (newPage === currentPage) return;

    setIsAnimating(true);
    setCurrentPage(newPage);
    onPageChange?.(newPage);

    // 简单动画：600ms后完成
    setTimeout(() => setIsAnimating(false), 600);
  };

  // 导航到指定页面
  const handleNavClick = (route: string) => {
    navigate(route);
  };

  // 相机推进效果
  useEffect(() => {
    if (isOpen) {
      // 相机向前推进
      cam.position.z = 8;
    } else {
      cam.position.z = 12;
    }
  }, [isOpen, cam]);

  return (
    <group ref={bookRef} position={[0, 0, 0]}>
      {/* 书籍主体 */}
      <group>
        {/* 左侧页面（已翻过） */}
        {currentPage > 0 && (
          <mesh
            position={[-2, 0, -0.1]}
            rotation={[0, -0.2, 0]}
            onClick={() => handlePageFlip('prev')}
          >
            <RoundedBox args={[4, 5.5, 0.06]} radius={0.03}>
              <meshStandardMaterial color="#F5F4F0" roughness={0.5} />
            </RoundedBox>
            <Text position={[-2, 2, 0.04]} fontSize={0.2} color="#546E7A">
              {PAGES[currentPage - 1]?.icon}
            </Text>
            <Text position={[-2, 0.5, 0.04]} fontSize={0.15} color="#2C3E50" maxWidth={3}>
              {PAGES[currentPage - 1]?.label}
            </Text>
          </mesh>
        )}

        {/* 当前页面 */}
        <group>
          <PageMesh
            page={PAGES[currentPage]}
            position={[0, 0, 0]}
            rotation={[0, 0, 0]}
            isOpen={true}
            onClick={() => handleNavClick(PAGES[currentPage].route)}
          />
        </group>

        {/* 右侧页面（未翻） */}
        {currentPage < PAGES.length - 1 && (
          <mesh
            position={[2, 0, 0.1]}
            rotation={[0, 0.1, 0]}
            onClick={() => handlePageFlip('next')}
          >
            <RoundedBox args={[4, 5.5, 0.06]} radius={0.03}>
              <meshStandardMaterial color="#FFFFF8" roughness={0.4} />
            </RoundedBox>
            <Text position={[2, 2, 0.04]} fontSize={0.2} color="#546E7A">
              {PAGES[currentPage + 1]?.icon}
            </Text>
            <Text position={[2, 0.5, 0.04]} fontSize={0.15} color="#2C3E50" maxWidth={3}>
              {PAGES[currentPage + 1]?.label}
            </Text>
          </mesh>
        )}
      </group>

      {/* 左侧翻页按钮 */}
      <group position={[-3.5, 0, 0]}>
        <mesh
          onClick={() => handlePageFlip('prev')}
          position={[0, 0, 0]}
        >
          <circleGeometry args={[0.4, 32]} />
          <meshStandardMaterial color="#2C3E50" transparent opacity={currentPage > 0 ? 0.8 : 0.3} />
        </mesh>
        <Text position={[0, 0, 0.02]} fontSize={0.25} color="#FAFAF7" anchorX="center">
          ←
        </Text>
      </group>

      {/* 右侧翻页按钮 */}
      <group position={[3.5, 0, 0]}>
        <mesh
          onClick={() => handlePageFlip('next')}
          position={[0, 0, 0]}
        >
          <circleGeometry args={[0.4, 32]} />
          <meshStandardMaterial color="#2C3E50" transparent opacity={currentPage < PAGES.length - 1 ? 0.8 : 0.3} />
        </mesh>
        <Text position={[0, 0, 0.02]} fontSize={0.25} color="#FAFAF7" anchorX="center">
          →
        </Text>
      </group>

      {/* 页码指示 */}
      <Text
        position={[0, -3.2, 0]}
        fontSize={0.15}
        color="#546E7A"
        anchorX="center"
      >
        {currentPage + 1} / {PAGES.length}
      </Text>
    </group>
  );
}