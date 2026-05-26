import { useState, useRef, type ChangeEvent } from 'react';

interface PlayerData { name: string; rank: string; }
interface SetupData {
  playerBlack: string; rankBlack: string;
  playerWhite: string; rankWhite: string;
  boardSize: number; komi: number;
}

const BOARD_SIZES = [9, 13, 19] as const;
const DEFAULT_KOMI: Record<number, number> = { 9: 6.5, 13: 6.5, 19: 6.5 };

function PlayerCard({ color, value, onChange }: {
  color: 'black' | 'white';
  value: PlayerData;
  onChange: (v: PlayerData) => void;
}) {
  const isBlack = color === 'black';
  return (
    <div className="flex flex-col gap-4 p-4 rounded-2xl"
      style={{
        background: isBlack ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.04)',
        border: `1px solid ${isBlack ? 'rgba(255,255,255,0.1)' : 'rgba(245,220,160,0.15)'}`,
      }}>
      <div className="flex items-center gap-3">
        <span
          className="w-8 h-8 rounded-full shrink-0"
          style={isBlack
            ? { background: 'radial-gradient(circle at 35% 30%, #555, #0a0a0a)', border: '2px solid #444', boxShadow: '0 3px 10px rgba(0,0,0,0.9)' }
            : { background: 'radial-gradient(circle at 35% 30%, #fff, #cacaca)', border: '2px solid #b0a898', boxShadow: '0 3px 10px rgba(0,0,0,0.5)' }}
        />
        <span className="text-sm font-bold" style={{ color: isBlack ? '#d0c8b8' : '#f8f0dc' }}>
          {isBlack ? '黑方' : '白方'}
        </span>
      </div>

      <Field
        label="姓名"
        placeholder={isBlack ? '黑棋玩家' : '白棋玩家'}
        value={value.name}
        onChange={name => onChange({ ...value, name })}
      />
      <Field
        label="棋力"
        placeholder="例：5段 / 7k"
        value={value.rank}
        onChange={rank => onChange({ ...value, rank })}
      />
    </div>
  );
}

function Field({ label, placeholder, value, onChange }: {
  label: string; placeholder: string; value: string; onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[10px] font-bold tracking-widest uppercase select-none"
        style={{ color: '#8a6840' }}>{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
        placeholder={placeholder}
        className="bg-transparent border-b text-sm pb-1.5 transition-colors placeholder:text-[#7a5a38]"
        style={{ borderColor: 'rgba(210,165,80,0.2)', color: '#d8c8a8' }}
        onFocus={e => { e.currentTarget.style.borderColor = 'rgba(245,160,30,0.5)'; }}
        onBlur={e => { e.currentTarget.style.borderColor = 'rgba(210,165,80,0.2)'; }}
      />
    </div>
  );
}

interface SetupModalProps {
  onStart: (data: SetupData) => void;
  onImport: () => void;
}

export function SetupModal({ onStart, onImport }: SetupModalProps) {
  const [black, setBlack] = useState<PlayerData>({ name: '', rank: '' });
  const [white, setWhite] = useState<PlayerData>({ name: '', rank: '' });
  const [boardSize, setBoardSize] = useState<number>(19);
  const [komi, setKomi] = useState(6.5);

  const handleSizeChange = (s: number) => {
    setBoardSize(s);
    setKomi(DEFAULT_KOMI[s] ?? 6.5);
  };

  const handleStart = () => {
    onStart({
      playerBlack: black.name, rankBlack: black.rank,
      playerWhite: white.name, rankWhite: white.rank,
      boardSize, komi,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in"
      style={{ background: 'rgba(5,4,2,0.92)' }}>

      <div className="w-[500px] rounded-3xl p-7 animate-modal-in"
        style={{
          background: 'linear-gradient(160deg, #1c1610 0%, #110e08 100%)',
          border: '1px solid rgba(210,165,80,0.22)',
          boxShadow: '0 40px 100px rgba(0,0,0,0.85), 0 0 0 1px rgba(210,165,80,0.05)',
        }}>

        {/* Logo */}
        <div className="text-center mb-7">
          <span className="logo-shimmer text-3xl font-black select-none"
            style={{
              background: 'linear-gradient(90deg,#f5a020,#e07818,#f5a020)',
              backgroundSize: '200% auto',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}>
            KifuFlow
          </span>
          <p className="text-xs mt-1.5 select-none" style={{ color: '#7a5a38' }}>
            填寫對局資料，或直接匯入棋譜
          </p>
        </div>

        {/* Player cards */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          <PlayerCard color="black" value={black} onChange={setBlack} />
          <PlayerCard color="white" value={white} onChange={setWhite} />
        </div>

        {/* Board settings */}
        <div className="flex items-end gap-4 mb-7 px-1">
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-bold tracking-widest uppercase select-none"
              style={{ color: '#8a6840' }}>棋盤大小</label>
            <div className="flex gap-2">
              {BOARD_SIZES.map(s => (
                <button
                  key={s}
                  onClick={() => handleSizeChange(s)}
                  className="text-xs px-3 py-1.5 rounded-full transition-all duration-150 font-mono font-semibold select-none"
                  style={boardSize === s
                    ? { background: 'rgba(245,160,30,0.2)', color: '#f5a020', border: '1px solid rgba(245,160,30,0.45)' }
                    : { background: 'rgba(210,165,80,0.06)', color: '#aa8050', border: '1px solid rgba(210,165,80,0.12)' }}
                >
                  {s}×{s}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 w-24">
            <label className="text-[10px] font-bold tracking-widest uppercase select-none"
              style={{ color: '#8a6840' }}>貼目</label>
            <input
              type="number"
              value={komi}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setKomi(Number(e.target.value))}
              step={0.5}
              className="bg-transparent border-b text-sm pb-1.5 font-mono w-full transition-colors"
              style={{ borderColor: 'rgba(210,165,80,0.2)', color: '#d8c8a8' }}
              onFocus={e => { e.currentTarget.style.borderColor = 'rgba(245,160,30,0.5)'; }}
              onBlur={e => { e.currentTarget.style.borderColor = 'rgba(210,165,80,0.2)'; }}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2.5">
          <button className="btn-action btn-action-primary" onClick={handleStart}>
            開始對局
          </button>
          <button className="btn-action" onClick={onImport}>
            ↑ 匯入棋譜（SGF）
          </button>
          <button className="btn-action btn-action-ghost text-xs" onClick={() => onStart({ playerBlack: '', rankBlack: '', playerWhite: '', rankWhite: '', boardSize: 19, komi: 6.5 })}>
            略過，直接開始
          </button>
        </div>
      </div>
    </div>
  );
}
