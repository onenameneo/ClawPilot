import { useState } from 'react'

interface Props {
  name?: string
  avatarUrl?: string
  sizeClassName?: string
  iconClassName?: string
  className?: string
}

export function AgentAvatar({
  name,
  avatarUrl,
  sizeClassName = 'w-10 h-10',
  iconClassName = 'w-5 h-5',
  className = 'rounded-xl bg-red-50 text-slate-600',
}: Props) {
  const [imageFailed, setImageFailed] = useState(false)
  const canUseImage = !!avatarUrl && !imageFailed

  return (
    <div className={`${sizeClassName} ${className} overflow-hidden flex items-center justify-center shrink-0`}>
      {canUseImage ? (
        <img
          src={avatarUrl}
          alt={name ? `${name} avatar` : 'Agent avatar'}
          className="w-full h-full object-cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span className={iconClassName === 'w-3 h-3' ? 'text-xs leading-none' : 'text-base leading-none'}>🤖</span>
      )}
    </div>
  )
}
