import { ImageOff, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useI18n } from '../i18n/i18n'
import { fileUrl } from '../lib/api'
import { prepareImage } from '../lib/images'
import { Modal, useUi } from '../ui/kit'

export function Photos({ keys }: { keys: string[] }) {
  const [open, setOpen] = useState<string>()
  const { t } = useI18n()
  if (!keys.length) return null
  return (
    <>
      <div className="photos" data-n={Math.min(keys.length, 4)}>
        {keys.map((k, i) => <button key={k} type="button" onClick={() => setOpen(k)} aria-label={t.photos.openAria(i + 1, keys.length)}><Img k={k} /></button>)}
      </div>
      {open && <Modal title={t.photos.modalTitle} className="viewer" onClose={() => setOpen(undefined)}><img src={fileUrl(open)} alt={t.photos.alt} /></Modal>}
    </>
  )
}
function Img({ k }: { k: string }) {
  const [bad, setBad] = useState(false)
  const { t } = useI18n()
  return bad ? <span className="img-bad"><ImageOff size={22} />{t.photos.unavailable}</span> : <img src={fileUrl(k)} alt={t.photos.alt} loading="lazy" onError={() => setBad(true)} />
}

/** اختيار صور محلية مع معاينة */
export function usePhotos(max: number) {
  const [files, setFiles] = useState<File[]>([])
  const { toast, fail } = useUi()
  const { t } = useI18n()
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files])
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls])
  const add = async (list: FileList | null) => {
    const room = max - files.length, picked = [...(list ?? [])]
    if (picked.length > room) toast(max === 1 ? t.photos.onlyOne : t.photos.maxPhotos(max), true)
    const ok: File[] = []
    for (const f of picked.slice(0, Math.max(0, room))) { try { ok.push(await prepareImage(f)) } catch (e) { fail(e) } }
    if (ok.length) setFiles((o) => [...o, ...ok].slice(0, max))
  }
  return { files, urls, add, remove: (i: number) => setFiles((o) => o.filter((_, n) => n !== i)), clear: () => setFiles([]) }
}
export function Thumbs({ urls, onRemove }: { urls: string[]; onRemove: (i: number) => void }) {
  const { t } = useI18n()
  return urls.length ? (
    <ul className="thumbs">{urls.map((u, i) => <li key={u}><img src={u} alt={t.photos.previewAlt(i + 1)} /><button type="button" className="icon-btn" aria-label={t.photos.removeAria(i + 1)} onClick={() => onRemove(i)}><X size={15} /></button></li>)}</ul>
  ) : null
}
