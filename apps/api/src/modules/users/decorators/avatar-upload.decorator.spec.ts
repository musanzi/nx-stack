import { Controller, INestApplication, Post, UploadedFile } from '@nestjs/common';
import { InMemoryDisk, StorageModule, StoredUpload } from '@nestjs/storage';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AVATARS_DISK } from '@api/shared/config';
import { ApiResponseInterceptor } from '@api/shared/interceptors';
import { AvatarFilesController } from '../controllers';
import { AvatarUpload } from './avatar-upload.decorator';

@Controller()
class AvatarUploadTestController {
  @Post('avatar')
  @AvatarUpload()
  upload(@UploadedFile() file?: StoredUpload): { key?: string } {
    return { key: file?.key };
  }
}

describe('Avatar files over HTTP', () => {
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  const page = Buffer.from('<html><script>alert(1)</script></html>');
  const disk = new InMemoryDisk();
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [StorageModule.forRoot({ disks: { [AVATARS_DISK]: disk } })],
      controllers: [AvatarUploadTestController, AvatarFilesController]
    }).compile();
    app = module.createNestApplication();
    app.useGlobalInterceptors(new ApiResponseInterceptor());
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  });

  afterAll(() => app.close());
  beforeEach(() => disk.clear());

  const upload = (content: Buffer, name: string, type: string) => {
    const body = new FormData();
    body.append('avatar', new Blob([new Uint8Array(content)], { type }), name);
    return fetch(`${url}/avatar`, { method: 'POST', body });
  };

  it('stores an image under a generated name and serves it back', async () => {
    const response = await upload(png, 'me.png', 'image/png');
    expect(response.status).toBe(201);
    const { data } = await response.json();
    expect(data.key).toMatch(/^[0-9a-f-]{36}\.png$/);

    const image = await fetch(`${url}/uploads/profiles/${data.key}`);
    expect(image.status).toBe(200);
    expect(image.headers.get('content-type')).toBe('image/png');
    expect(image.headers.get('content-disposition')).toMatch(/^inline/);
    expect(image.headers.get('cache-control')).toBe('public, max-age=0');
    expect(Buffer.from(await image.arrayBuffer())).toEqual(png);
  });

  it('refuses a page disguised as an image and stores nothing', async () => {
    const response = await upload(page, 'me.png', 'image/png');
    expect(response.status).toBe(415);
    expect((await response.json()).message).toBe('Format non pris en charge. Choisissez une image JPEG, PNG ou WebP.');
    expect(disk.keys()).toEqual([]);
  });

  it('refuses an image over 5 MB and stores nothing', async () => {
    const response = await upload(Buffer.concat([png, Buffer.alloc(5 * 1024 * 1024)]), 'me.png', 'image/png');
    expect(response.status).toBe(413);
    expect((await response.json()).message).toBe('Image trop volumineuse (5 Mo maximum).');
    expect(disk.keys()).toEqual([]);
  });

  it.each(['old.html', 'old.svg'])('serves the legacy file %s as a download', async (name) => {
    await disk.put(name, page);
    const response = await fetch(`${url}/uploads/profiles/${name}`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-disposition')).toMatch(/^attachment/);
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it.each(['missing.png', '..%2Fsecret.png'])('answers 404 for %s', async (name) => {
    expect((await fetch(`${url}/uploads/profiles/${name}`)).status).toBe(404);
  });
});
