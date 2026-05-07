import React, { useState } from 'react';
import { Sparkles, Brain, Compass, Star, MessageCircle } from 'lucide-react';
import Tarot3D from './Tarot3D';
import NumerologistChat from './NumerologistChat';
import AstrologySection from './AstrologySection';
import { UserInput, MatrixNumbers, AstrologyData } from '../types';

interface OracleHubProps {
  userInput: UserInput | null;
  matrix: MatrixNumbers | null;
  astrology: AstrologyData | null;
}

const OracleHub: React.FC<OracleHubProps> = ({ userInput, matrix, astrology }) => {
  const [activeTool, setActiveTool] = useState<'chat' | 'tarot3d' | 'astrology'>('chat');

  const tools = [
    { id: 'chat', label: 'Совет Оракула', icon: MessageCircle },
    { id: 'tarot3d', label: '3D Таро', icon: Brain },
    { id: 'astrology', label: 'Астрология', icon: Star },
  ] as const;

  return (
    <div className="w-full max-w-6xl mx-auto space-y-8">
      <div className="flex justify-center gap-4">
        {tools.map(tool => (
          <button
            key={tool.id}
            onClick={() => setActiveTool(tool.id)}
            className={`flex items-center gap-2 px-6 py-3 rounded-full font-bold transition-all ${
              activeTool === tool.id ? 'bg-mystic-gold text-black' : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <tool.icon size={20} />
            {tool.label}
          </button>
        ))}
      </div>

      <div className="min-h-[600px] card-3d p-8">
        {activeTool === 'chat' && <NumerologistChat userInput={userInput} matrix={matrix} astrology={astrology} />}
        {activeTool === 'tarot3d' && <Tarot3D />}
        {activeTool === 'astrology' && <AstrologySection userInput={userInput} />}
      </div>
    </div>
  );
};

export default OracleHub;
