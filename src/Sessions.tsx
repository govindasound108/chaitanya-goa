import type {EventRow} from './data';
import {range} from './events';
import {T, type Lang} from './i18n';

// The hours of a programme held in more than one language: "8:30 – 9:30 AM  in Russian", one line each
export default function Sessions({of, lang}: {of: EventRow; lang: Lang}) {
  return (
    <span className="sessions">
      {of.sessions?.map(s => <span key={s.lang}><b>{range(s, lang)}</b><i>{T[lang].heldIn[s.lang]}</i></span>)}
    </span>
  );
}
