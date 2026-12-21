import { beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { AppStatus } from '../../types/appStatus';
import { actions, loadReceiver, player, view } from './receiver';

let receiver: Awaited<ReturnType<typeof loadReceiver>>;

beforeAll(async () => {
    receiver = await loadReceiver();
});

beforeEach(() => {
    receiver.PlaybackManager.playbackState.isChangingStream = false;
    player.state = 'PLAYING';
    view.status = AppStatus.PlayingWithControls;
});

describe('a failed stream change', () => {
    test.each([
        [
            'request error',
            (): Promise<object> => Promise.reject(new Error('400'))
        ],
        [
            'error code',
            (): Promise<object> => Promise.resolve({ ErrorCode: 'NotAllowed' })
        ],
        [
            'no media source',
            (): Promise<object> => Promise.resolve({ MediaSources: [] })
        ]
    ])('keeps the current stream (%s)', async (_name, response) => {
        actions.getPlaybackInfo.mockImplementation(response);

        await receiver.maincontroller.changeStream(
            receiver.PlaybackManager.playbackState,
            1,
            { AudioStreamIndex: 2 }
        );

        expect(receiver.PlaybackManager.playbackState.isChangingStream).toBe(
            false
        );
        expect(view.status).toBe(AppStatus.PlayingWithControls);
    });
});
