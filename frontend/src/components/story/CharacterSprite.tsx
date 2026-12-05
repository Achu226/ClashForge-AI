import { forwardRef } from 'react';
import type { CharacterAsset } from '../../lib/characterRegistry';
import { cn } from '../../lib/utils';

export interface CharacterSpriteProps {
  character: CharacterAsset;
  className?: string;
  imgClassName?: string;
  idleDelay?: string;
  loading?: 'eager' | 'lazy';
}

export const CharacterSprite = forwardRef<HTMLDivElement, CharacterSpriteProps>(
  ({ character, className, imgClassName, idleDelay = '0s', loading = 'lazy' }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'pointer-events-auto group select-none',
          className,
        )}
      >
        <div
          className={cn(
            'relative transition-transform duration-300 ease-out group-hover:scale-[1.04]',
            character.idleMode !== 'none' && 'animate-gentle-bob',
          )}
          style={character.idleMode !== 'none' ? { animationDelay: idleDelay } : undefined}
        >
          <img
            src={character.src}
            alt={character.name}
            loading={loading}
            draggable={false}
            className={cn(
              'h-auto w-full object-contain transition-[filter] duration-300 group-hover:brightness-110',
              'drop-shadow-[0_20px_32px_rgba(0,0,0,0.72)]',
              imgClassName,
            )}
          />
          {character.groundShadow && (
            <div
              aria-hidden="true"
              className="pointer-events-none mx-auto -mt-3 h-4 w-3/4 rounded-full bg-black/55 blur-md"
            />
          )}
        </div>
      </div>
    );
  },
);

CharacterSprite.displayName = 'CharacterSprite';
