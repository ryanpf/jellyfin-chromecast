import { beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { AppStatus } from '../../types/appStatus';
import { emit, loadReceiver, player, view } from './receiver';

let receiver: Awaited<ReturnType<typeof loadReceiver>>;

beforeAll(async () => {
    receiver = await loadReceiver();
});

beforeEach(() => {
    const state = receiver.PlaybackManager.playbackState;

    receiver.PlaybackManager.resetPlaylist();
    state.isChangingStream = false;
    state.mediaType = 'Video';
    player.state = 'PLAYING';
    view.status = AppStatus.PlayingWithControls;
});

describe('idle screen', () => {
    test('stays away when changing streams aborts the old one', async () => {
        receiver.PlaybackManager.playbackState.isChangingStream = true;
        player.state = 'IDLE';
        view.status = AppStatus.Backdrop;

        await emit('ABORT');

        expect(view.status).toBe(AppStatus.Backdrop);
    });

    test('stays away when an abort arrives during playback', async () => {
        await emit('ABORT');

        expect(view.status).toBe(AppStatus.PlayingWithControls);
    });

    test('is shown when an abort leaves nothing playing', async () => {
        player.state = 'IDLE';

        await emit('ABORT');

        expect(view.status).toBe(AppStatus.Waiting);
    });

    test.each([
        ['Video', AppStatus.PlayingWithControls],
        ['Audio', AppStatus.Audio]
    ])('is replaced once %s plays', async (mediaType, expected) => {
        receiver.PlaybackManager.playbackState.mediaType = mediaType;
        view.status = AppStatus.Waiting;

        await emit('PLAYING');

        expect(view.status).toBe(expected);
    });

    test.each(['BUFFERING', 'LOADING', 'PLAYING', 'PAUSED'])(
        'stays away when a sender connects while %s',
        (state) => {
            player.state = state;

            receiver.CommandHandler.IdentifyHandler();

            expect(view.status).toBe(AppStatus.PlayingWithControls);
        }
    );
});
