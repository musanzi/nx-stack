import { Controller, Get, Param, Req, Res, StreamableFile } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { InjectDisk, serveFile, StorageDisk } from '@nestjs/storage';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { AVATARS_DISK } from '@api/shared/config';

@ApiExcludeController()
@Controller('uploads/profiles')
export class AvatarFilesController {
  constructor(@InjectDisk(AVATARS_DISK) private readonly avatars: StorageDisk) {}

  @Get(':file')
  @Public()
  @SkipThrottle()
  serve(
    @Param('file') file: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ): Promise<StreamableFile | undefined> {
    return serveFile(this.avatars, file, {
      req,
      res,
      disposition: 'inline',
      cacheControl: 'public, max-age=0'
    });
  }
}
