import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { useSemester } from '../contexts/SemesterContext';

interface BookProps {
  name: string;
  color: string;
  position: [number, number, number];
  isActive: boolean;
  onClick: () => void;
}

function Book({ name, color, position, isActive, onClick }: BookProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    const targetScale = hovered || isActive ? 1.08 : 1;
    meshRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), delta * 8);
  });

  return (
    <group position={position}>
      <mesh
        ref={meshRef}
        onClick={onClick}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
      >
        <boxGeometry args={[0.8, 1.4, 0.25]} />
        <meshStandardMaterial
          color={isActive ? '#C0392B' : hovered ? '#546E7A' : color}
          roughness={0.6}
          metalness={0.1}
        />
      </mesh>
      {/* 书脊装饰线 */}
      <mesh position={[0, 0, 0.13]}>
        <boxGeometry args={[0.02, 1.2, 0.02]} />
        <meshStandardMaterial color="#FAFAF7" roughness={0.5} />
      </mesh>
      {/* 书名 */}
      <Text
        position={[0, 0, 0.13]}
        rotation={[0, 0, Math.PI / 2]}
        fontSize={0.12}
        color="#FAFAF7"
        anchorX="center"
        anchorY="middle"
        maxWidth={1.1}
      >
        {name}
      </Text>
      {/* 高亮边框 */}
      {isActive && (
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.84, 1.44, 0.27]} />
          <meshBasicMaterial color="#C0392B" wireframe />
        </mesh>
      )}
    </group>
  );
}

export default function BookShelf() {
  const { currentSemester, semesters, activateSemester } = useSemester();
  const [selectedId, setSelectedId] = useState<number | null>(currentSemester?.id ?? null);

  const handleBookClick = async (semesterId: number) => {
    setSelectedId(semesterId);
    if (semesterId !== currentSemester?.id) {
      await activateSemester(semesterId);
    }
  };

  // 书架层数 - 最多显示6本书
  const displaySemesters = semesters.slice(0, 6);

  return (
    <group position={[-4, 0, 0]}>
      {/* 书架背板 */}
      <mesh position={[0, 0, -0.15]}>
        <boxGeometry args={[2.5, 5, 0.1]} />
        <meshStandardMaterial color="#8B7355" roughness={0.9} />
      </mesh>

      {/* 书架侧板 */}
      <mesh position={[-1.2, 0, 0]}>
        <boxGeometry args={[0.1, 5, 0.6]} />
        <meshStandardMaterial color="#6B5344" roughness={0.9} />
      </mesh>
      <mesh position={[1.2, 0, 0]}>
        <boxGeometry args={[0.1, 5, 0.6]} />
        <meshStandardMaterial color="#6B5344" roughness={0.9} />
      </mesh>

      {/* 书架层板 */}
      {[-1.5, -0.3, 0.9, 2.1].map((y, i) => (
        <mesh key={i} position={[0, y, 0]}>
          <boxGeometry args={[2.4, 0.08, 0.5]} />
          <meshStandardMaterial color="#A08060" roughness={0.8} />
        </mesh>
      ))}

      {/* 书籍 */}
      {displaySemesters.map((semester, index) => {
        const row = Math.floor(index / 2);
        const col = index % 2;
        const x = col === 0 ? -0.5 : 0.5;
        const y = row * 1.8 - 0.8;
        return (
          <Book
            key={semester.id}
            name={semester.name.replace('年', '\n年').replace('春季', '春').replace('秋季', '秋')}
            color={row === 0 ? '#2C3E50' : row === 1 ? '#5B7F95' : row === 2 ? '#7DAF9C' : '#E67E22'}
            position={[x, y, 0.15]}
            isActive={semester.id === selectedId}
            onClick={() => handleBookClick(semester.id)}
          />
        );
      })}

      {/* 书架顶部装饰 */}
      <mesh position={[0, 2.55, 0]}>
        <boxGeometry args={[2.5, 0.1, 0.6]} />
        <meshStandardMaterial color="#6B5344" roughness={0.9} />
      </mesh>
    </group>
  );
}