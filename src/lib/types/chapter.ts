export interface Chapter {
  id:            string
  name:          string
  chapterNumber: number
  /** Original source number; unlike chapterNumber, this is never inferred from the title. */
  sourceChapterNumber?: number | null
  sourceOrder:   number
  read:          boolean
  downloaded:    boolean
  bookmarked:    boolean
  pageCount:     number
  pdfSource?:    boolean
  pages?:        string[]
  mangaId:       string
  fetchedAt?:    string
  uploadDate?:   string | null
  realUrl?:      string | null
  lastPageRead?: number
  lastReadAt?:   string
  scanlator?:    string | null
  manga?: {
    id:           string
    title:        string
    thumbnailUrl: string
    inLibrary:    boolean
  } | null
}