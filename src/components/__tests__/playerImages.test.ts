import { describe, expect, test } from 'vitest';
import { setPlayerImages } from '../playerImages';

const element = (): HTMLElement & { props: Record<string, string> } => {
    const props: Record<string, string> = {};

    return {
        props,
        style: {
            setProperty: (name: string, value: string): void => {
                props[name] = value;
            }
        }
    } as unknown as HTMLElement & { props: Record<string, string> };
};

describe('player images', () => {
    const urls = {
        banner: 'https://receiver.example/assets/banner-1.svg',
        spinner: 'https://receiver.example/assets/spinner-1.png'
    };

    test('are set on the player and the body', () => {
        const body = element();
        const player = element();

        setPlayerImages(body, player, urls);

        expect(body.props).toEqual({
            '--playback-logo-image': `url("${urls.banner}")`
        });
        expect(player.props).toEqual({
            '--spinner-image': `url("${urls.spinner}")`,
            '--watermark-image': `url("${urls.banner}")`
        });
    });

    test('still set the body without a player', () => {
        const body = element();

        setPlayerImages(body, null, urls);

        expect(Object.keys(body.props)).toEqual(['--playback-logo-image']);
    });
});
