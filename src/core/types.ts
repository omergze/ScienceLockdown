export type LabId = 'math' | 'physics' | 'biology' | 'chemistry' | 'final';
export type RoomId = 'hub' | 'math' | 'physics' | 'biology' | 'chemistry' | 'control';
export type GameMode = 'escape' | 'learning';
export type QualityPreset = 'low' | 'medium' | 'high' | 'ultra';

export const LAB_ORDER: LabId[] = ['math', 'physics', 'biology', 'chemistry'];

export const LAB_META: Record<LabId, { name: string; short: string; color: string; room: RoomId; cardId: string; cardName: string }> = {
  math: { name: 'Matematik Odası', short: 'Matematik', color: '#4aa8ff', room: 'math', cardId: 'card_math', cardName: 'Matematik Erişim Kartı' },
  physics: { name: 'Fizik Laboratuvarı', short: 'Fizik', color: '#ffb02e', room: 'physics', cardId: 'card_physics', cardName: 'Fizik Erişim Kartı' },
  biology: { name: 'Biyoloji Laboratuvarı', short: 'Biyoloji', color: '#4ad66d', room: 'biology', cardId: 'card_biology', cardName: 'Biyoloji Erişim Kartı' },
  chemistry: { name: 'Kimya Laboratuvarı', short: 'Kimya', color: '#b37bff', room: 'chemistry', cardId: 'card_chemistry', cardName: 'Kimya Erişim Kartı' },
  final: { name: 'Merkez Kontrol Odası', short: 'Kontrol', color: '#ff5a4a', room: 'control', cardId: '', cardName: '' },
};

export const ROOM_NAMES: Record<RoomId, string> = {
  hub: 'Ana Koridor',
  math: 'Matematik Odası',
  physics: 'Fizik Laboratuvarı',
  biology: 'Biyoloji Laboratuvarı',
  chemistry: 'Kimya Laboratuvarı',
  control: 'Merkez Kontrol Odası',
};
