import {MapPinIcon} from '@heroicons/react/24/solid';

// Where a meeting is held, with the classic map pin so that the name reads as a place
export default function Place({of}: {of: string}) {
  return <span className="place"><MapPinIcon aria-hidden />{of}</span>;
}
