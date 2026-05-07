import React, { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, PresentationControls, Stage, Float } from '@react-three/drei';
import * as THREE from 'three';

const TarotCard3D = ({ position, onClick }: { position: [number, number, number], onClick: () => void }) => {
  const mesh = useRef<THREE.Mesh>(null!);
  const [hovered, setHover] = useState(false);

  useFrame((state, delta) => {
    if (mesh.current) {
      mesh.current.rotation.y += delta * 0.1;
    }
  });

  return (
    <mesh
      ref={mesh}
      position={position}
      onClick={onClick}
      onPointerOver={() => setHover(true)}
      onPointerOut={() => setHover(false)}
    >
      <boxGeometry args={[1, 1.5, 0.05]} />
      <meshStandardMaterial color={hovered ? 'gold' : 'purple'} />
    </mesh>
  );
};

const Tarot3D: React.FC = () => {
  const [cards, setCards] = useState<number[]>([]);

  const handleCardClick = (index: number) => {
    if (!cards.includes(index)) {
      setCards([...cards, index]);
    }
  };

  return (
    <div className="h-[500px] w-full">
      <Canvas dpr={[1, 2]} shadows camera={{ fov: 45 }}>
        <ambientLight intensity={0.5} />
        <spotLight position={[10, 10, 10]} angle={0.15} penumbra={1} />
        <PresentationControls global zoom={0.8} rotation={[0, -Math.PI / 4, 0]} polar={[-Math.PI / 4, Math.PI / 4]} azimuth={[-Math.PI / 4, Math.PI / 4]}>
          <Stage environment="city">
            {[...Array(3)].map((_, i) => (
              <TarotCard3D key={i} position={[i * 1.5 - 1.5, 0, 0]} onClick={() => handleCardClick(i)} />
            ))}
          </Stage>
        </PresentationControls>
      </Canvas>
      <div className="text-center text-white mt-4">
        {cards.length === 0 ? "Выберите карту" : `Выбрано карт: ${cards.length}`}
      </div>
    </div>
  );
};

export default Tarot3D;
