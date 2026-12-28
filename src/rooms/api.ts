/** Phòng trò chuyện: lấy trạng thái phòng từ máy chủ (máy chủ kiểm tra quyền vào phòng mỗi lần). */
import type { ItemKey } from '../social/store'
import type { Style } from '../social/charm'

export interface Seat { seat: number; uid: string; name: string; mic: boolean }
export interface Person { uid: string; name: string; muted: boolean }
export interface Msg { id: number; uid: string | null; name: string; kind: 'text' | 'gift' | 'system'; body: string; t: number; meta?: { enter?: string; lv?: number; vip?: number; item: ItemKey; qty: number; pct: number; pcts?: number[]; amount: number; paid: number; to: string; to_name: string } | null }
export interface RoomInfo { id: string; name: string; notice: string; color: string; owner: string; owner_name: string; locked: boolean; locked_seats: number[]; bg?: number; charm?: number }
export interface RoomState { room: RoomInfo; me: { uid: string; owner: boolean; muted: boolean }; chan: string; seats: Seat[]; people: Person[]; banned: { uid: string; name: string }[] | null; messages: Msg[]; styles?: Record<string, Style> }

export interface RoomCard { id: string; name: string; color: string; notice: string; owner: string; owner_name: string; locked: boolean; online: number; charm?: number; seated: { uid: string; name: string; mic: boolean }[] }
export interface ProfileInfo { uid: string; name: string; code: string; since: number; friends: number; gifts_in: number; wagered: number; style?: Style; room: { id: string; name: string; color: string; notice: string; locked: boolean; online: number; charm?: number } | null }
export const ROOM_PRICE = 5_000_000
