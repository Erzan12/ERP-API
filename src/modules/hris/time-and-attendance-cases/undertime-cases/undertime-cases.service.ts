import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/config/prisma/prisma.service';

@Injectable()
export class UndertimeCasesService {
    constructor(private readonly prisma: PrismaService) {}

}
