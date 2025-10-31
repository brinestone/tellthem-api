import { Public } from '@modules/auth/decorators';
import { Controller, Get, Logger } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { LookupCampaignSchema } from './dto/category.dto';
import { CategoryService } from './services/category.service';

@Controller('categories')
@Public()
@ApiTags('Public Api')
export class CategoryController {
  private logger = new Logger(CategoryController.name);
  constructor(private categoryService: CategoryService) {}

  @Get()
  async findAllCategories() {
    return await this.categoryService.findAll();
  }

  @Get('lookup')
  async lookupCategories() {
    const result = await this.categoryService.lookupCategories();
    return z.array(LookupCampaignSchema).parse(result);
  }
}
