export type ReactionKind = 'like' | 'love' | 'happy' | 'sad'
export type Privacy = 'public' | 'friends' | 'onlyMe'
export type Reaction = { _id?: string; createdBy: string; reaction: ReactionKind }
export type Paged<T> = { dataInfo: { count: number; totalPages: number; page: number; limit: number }; data: T[] }

export type Comment = {
  _id: string; author: string; content?: string | null; attachment?: string[]; reactions?: Reaction[]
  postId: string; replyCommentId?: string; createdAt: string; replies?: Comment[]
}
export type Post = {
  _id: string; author: string | { _id: string }; content?: string | null; attachment?: string[]; mentions?: string[] | null
  reactions?: Reaction[]; privacy: Privacy; allowShare?: boolean; createdAt: string; comments?: Comment[]
}
/** أقل بيانات محتاجينها عشان نعرض شخص */
export type Person = { _id: string; name: string; image: string | null; gone?: boolean }
export type Profile = Person & { isPrivate: boolean; followers: number; following: number; age?: number; canSee: boolean }
export type RawUser = { _id: string; fName?: string; lName?: string; fullName?: string; image?: string | null; profilePicture?: string | null }

export type Message = { _id: string; content: string; createdBy: string | RawUser; createdAt: string }
export type Group = { _id: string; group: string; groupImage?: string; roomId: string; participants: string[]; messages: Message[]; createdAt?: string }
export type Me = { user: Person & { email: string; gender: string }; friends: Person[]; groups: Group[] }

export type Notification = {
  _id: string; senderId: RawUser | null; targetId: string; targetModel: 'User' | 'Post' | 'Comment'; isRead: boolean; createdAt: string
  type: 'follow' | 'follow_request' | 'follow_accepted' | 'post_reaction' | 'comment' | 'reply' | 'comment_reaction' | 'mention'
}
export type FollowRequest = { _id: string; followerId: RawUser | null; createdAt: string }
export type FollowState = 'none' | 'pending' | 'following'
