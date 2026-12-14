import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AbstractController } from '@api/shared/abstracts';
import { Can } from '@nestjs/authorization';
import { AdminPolicy } from '@api/modules/auth/policies';
import { IStatItem, StatItem } from '../interfaces';
import { FindStats } from '../queries';

@ApiTags('stats')
@Controller('stats')
@Can(AdminPolicy, 'administer')
export class StatsController extends AbstractController {
  @Get()
  @ApiOperation({ summary: 'Get statistics (admin only)' })
  @ApiOkResponse({ type: [StatItem], description: 'List of statistics' })
  findAll(): Promise<IStatItem[]> {
    return this.queryHandler.execute(new FindStats());
  }
}
