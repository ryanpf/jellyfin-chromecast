import { RepeatMode } from '@jellyfin/sdk/lib/generated-client/models/repeat-mode';

import './components/maincontroller';
import { setPlayerImages } from './components/playerImages';
import './css/jellyfin.css';

window.mediaElement = document.getElementById('video-player');

setPlayerImages(document.body, window.mediaElement);

window.repeatMode = RepeatMode.RepeatNone;
