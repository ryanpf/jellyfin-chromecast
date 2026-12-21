import { beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { actions, emit, loadReceiver, player } from './receiver';

let receiver: Awaited<ReturnType<typeof loadReceiver>>;

beforeAll(async () => {
    receiver = await loadReceiver();
});

beforeEach(() => {
    actions.getPlaybackInfo.mockReset().mockResolvedValue({});
    actions.reportPlaybackStopped.mockReset().mockResolvedValue(undefined);
    receiver.PlaybackManager.playbackState.isChangingStream = false;
    player.state = 'PLAYING';
    player.currentTime = 31.23456789;
});

describe('positions are whole ticks', () => {
    test('for the current position', () => {
        expect(
            receiver.helpers.getCurrentPositionTicks(
                receiver.PlaybackManager.playbackState
            )
        ).toBe(312345679);
    });

    test('when playback stops', async () => {
        await emit('MEDIA_FINISHED', {
            currentMediaTime: 31.23456789,
            endedReason: 'STOPPED'
        });

        expect(
            actions.reportPlaybackStopped.mock.calls[0][1].PositionTicks
        ).toBe(312345679);
    });

    test('when a stream change starts at a position', async () => {
        await receiver.maincontroller.changeStream(
            receiver.PlaybackManager.playbackState,
            312345678.9,
            { AudioStreamIndex: 2 }
        );

        expect(actions.getPlaybackInfo.mock.calls[0][3]).toBe(312345679);
    });
});
