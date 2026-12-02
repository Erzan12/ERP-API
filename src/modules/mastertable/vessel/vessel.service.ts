import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from 'src/config/prisma/prisma.service';
import { RequestUser } from 'src/utils/types/request-user.interface';
import {
  CreateVesselWithDetailsDto,
  UpdateVesselWithDetailsDto,
} from './dto/vessel.dto';
import { AssignedLocationPaginationDto } from 'src/utils/dtos/assigned-location-pagination.dto';

@Injectable()
export class VesselService {
  constructor(private readonly prisma: PrismaService) {}

  // Helper for auth check
  private async assertAdminAccess(userId: string) {
    const requestUser = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        employee: { include: { person: true, position: true } },
        user_roles: true,
      },
    });

    if (!requestUser?.employee?.person) {
      throw new BadRequestException('User does not exist.');
    }

    const allowedRoles = ['Administrator', 'Super Administrator'];
    const canView = requestUser.user_roles.some((role) =>
      allowedRoles.includes(role.role_name),
    );

    if (!canView) {
      throw new ForbiddenException(
        'You are not authorized to perform this action',
      );
    }

    return requestUser;
  }

  async getAssignedLocations(
    user: RequestUser,
    dto: AssignedLocationPaginationDto,
  ) {
    const { search, sortBy, order, page, perPage } = dto;

    await this.assertAdminAccess(user.id);

    const skip = (page - 1) * perPage;

    const where = search
      ? {
          name: {
            contains: search.trim(),
            mode: 'insensitive' as const,
          },
        }
      : {};

    const orderBy = sortBy === 'type' ? { type: order } : { name: order };

    const [assignedLocations, total] = await Promise.all([
      this.prisma.workAssignment.findMany({
        where,
        orderBy,
        skip,
        take: perPage,
      }),

      this.prisma.workAssignment.count({
        where,
      }),
    ]);

    return {
      status: 'success',
      message: 'List of vessel and user location available',
      count: total,
      page,
      perPage,
      assignedLocations,
    };
  }

  async getVessels(user: RequestUser) {
    await this.assertAdminAccess(user.id);

    const vessels = await this.prisma.vessel.findMany({
      where: {
        is_active: true,
      },
      include: {
        vesselDetails: true,
      },
    });

    return {
      status: 'success',
      message: 'Here is the list of Vessels',
      vessels,
    };
  }

  async getVessel(user: RequestUser, vesselId: string) {
    await this.assertAdminAccess(user.id);

    const vessel = await this.prisma.vessel.findUnique({
      where: { id: vesselId, is_active: true },
      include: {
        vesselDetails: true,
      },
    });

    if (vessel?.is_active === false) {
      throw new BadRequestException('Vessel is not active or deactivated');
    }

    return {
      status: 'success',
      message: 'Here is the Vessel',
      vessel,
    };
  }

  async createVessel(user: RequestUser, dto: CreateVesselWithDetailsDto) {
    const { vessel, vessel_details } = dto;

    const requestUser = await this.assertAdminAccess(user.id);

    const existingVessel = await this.prisma.vessel.findFirst({
      where: {
        name: vessel.name,
      },
    });

    if (existingVessel) {
      throw new ConflictException('Vessel already exist!');
    }

    const newVessel = await this.prisma.vessel.create({
      data: {
        company_id: vessel.company_id,
        name: vessel.name,
        type: vessel.type,
        vesselDetails: {
          create: {
            price_sold: vessel_details.price_sold,
            price_paid: vessel_details.price_paid,
            length_loa: vessel_details.length_loa,
            length_lbp: vessel_details.length_lbp,
            breadth: vessel_details.breadth,
            depth: vessel_details.depth,
            draft: vessel_details.draft,
            year_built: vessel_details.year_built,
            builder: vessel_details.builder,
            place_built: vessel_details.place_built,
            jap_dwt: vessel_details.jap_dwt,
            bale_capacity: vessel_details.bale_capacity,
            grain_capacity: vessel_details.grain_capacity,
            hatch_size: vessel_details.hatch_size,
            hatch_type: vessel_details.hatch_type,
            hull_type: vessel_details.hull_type,
            hull_number: vessel_details.hull_number,
            fuel_type: vessel_details.fuel_type,
            gearbox_ratio: vessel_details.gearbox_ratio,
            year_last_drydocked: vessel_details.year_last_drydock,
            place_last_drydocked: vessel_details.place_last_drydock,
            phil_dwt: vessel_details.phil_dwt,
            gross_tonnage: vessel_details.gross_tonnage,
            net_tonnage: vessel_details.net_tonnage,
            main_engine: vessel_details.main_engine_rating,
            main_engine_rating: vessel_details.main_engine_rating,
            main_engine_actual_rating: vessel_details.main_engine_actual_rating,
            model_serial_no: vessel_details.model_serial_no,
            estimated_fuel_consumption:
              vessel_details.estimated_fuel_consumption,
            bow_thrusters: vessel_details.bow_thrusters,
            propeller: vessel_details.propeller,
            call_sign: vessel_details.call_sign,
            imo_no: vessel_details.imo_no,
            mmsi_no: vessel_details.mmsi_no,
            maiden_voyage: vessel_details.maiden_voyage
              ? new Date(vessel_details.maiden_voyage)
              : undefined,
            min_main_engine_rating: vessel_details.min_main_engine_rating,
            max_main_engine_rating: vessel_details.max_main_engine_rating,
            auxillary_engine_1_rating: vessel_details.auxillary_engine_1_rating,
            auxillary_engine_2_rating: vessel_details.auxillary_engine_2_rating,
            auxillary_engine_3_rating: vessel_details.auxillary_engine_3_rating,
            generator_set_rating: vessel_details.generator_set_rating,
            crane_rating: vessel_details.crane_rating,
            is_coupled_generator: vessel_details.is_coupled_generator,
            min_service_knots: vessel_details.min_service_knots,
            max_service_knots: vessel_details.max_service_knots,
            bank_account_number: vessel_details.bank_account_number,
            bank_account_name: vessel_details.bank_account_name,
          },
        },
        created_by: user.id,
      },
    });

    const userName = `${requestUser.employee.person?.first_name} ${requestUser.employee.person?.last_name}`;
    const userPosition = requestUser.employee.position?.name;

    return {
      status: 'success',
      message: 'New vessel has been created',
      newVessel,
      created_by: `${userName} - ${userPosition}`,
    };
  }

  async updateVessel(
    user: RequestUser,
    dto: UpdateVesselWithDetailsDto,
    vesselId: string,
  ) {
    const { update_vessel, update_vessel_details } = dto;

    const requestUser = await this.assertAdminAccess(user.id);

    const existingVessel = await this.prisma.vessel.findUnique({
      where: { id: vesselId },
      include: {
        vesselDetails: true,
      },
    });

    if (!existingVessel || existingVessel.is_active) {
      throw new BadRequestException('Vessel does not exists or is inactive.');
    }

    const vessel = await this.prisma.vessel.update({
      where: { id: vesselId, is_active: true },
      data: {
        company_id: update_vessel.company_id ?? existingVessel.company_id,
        name: update_vessel.name ?? existingVessel.name,
        type: update_vessel.type ?? existingVessel.type,
        vesselDetails: {
          update: {
            price_sold:
              update_vessel_details.price_sold ??
              existingVessel.vesselDetails?.price_sold,
            price_paid:
              update_vessel_details.price_paid ??
              existingVessel.vesselDetails?.price_paid,
            length_loa:
              update_vessel_details.length_loa ??
              existingVessel.vesselDetails?.length_loa,
            length_lbp:
              update_vessel_details.length_lbp ??
              existingVessel.vesselDetails?.length_lbp,
            breadth:
              update_vessel_details.breadth ??
              existingVessel.vesselDetails?.breadth,
            depth:
              update_vessel_details.depth ??
              existingVessel.vesselDetails?.depth,
            draft:
              update_vessel_details.draft ??
              existingVessel.vesselDetails?.draft,
            year_built:
              update_vessel_details.year_built ??
              existingVessel.vesselDetails?.year_built,
            builder:
              update_vessel_details.builder ??
              existingVessel.vesselDetails?.builder,
            place_built:
              update_vessel_details.place_built ??
              existingVessel.vesselDetails?.place_built,
            jap_dwt:
              update_vessel_details.jap_dwt ??
              existingVessel.vesselDetails?.jap_dwt,
            bale_capacity:
              update_vessel_details.bale_capacity ??
              existingVessel.vesselDetails?.bale_capacity,
            grain_capacity:
              update_vessel_details.grain_capacity ??
              existingVessel.vesselDetails?.grain_capacity,
            hatch_size:
              update_vessel_details.hatch_size ??
              existingVessel.vesselDetails?.hatch_size,
            hatch_type:
              update_vessel_details.hatch_type ??
              existingVessel.vesselDetails?.hatch_type,
            hull_type:
              update_vessel_details.hull_type ??
              existingVessel.vesselDetails?.hull_type,
            hull_number:
              update_vessel_details.hull_number ??
              existingVessel.vesselDetails?.hull_number,
            fuel_type:
              update_vessel_details.fuel_type ??
              existingVessel.vesselDetails?.fuel_type,
            gearbox_ratio:
              update_vessel_details.gearbox_ratio ??
              existingVessel.vesselDetails?.gearbox_ratio,
            year_last_drydocked:
              update_vessel_details.year_last_drydock ??
              existingVessel.vesselDetails?.year_last_drydocked,
            place_last_drydocked:
              update_vessel_details.place_last_drydock ??
              existingVessel.vesselDetails?.place_last_drydocked,
            phil_dwt:
              update_vessel_details.phil_dwt ??
              existingVessel.vesselDetails?.phil_dwt,
            gross_tonnage:
              update_vessel_details.gross_tonnage ??
              existingVessel.vesselDetails?.gross_tonnage,
            net_tonnage:
              update_vessel_details.net_tonnage ??
              existingVessel.vesselDetails?.net_tonnage,
            main_engine:
              update_vessel_details.main_engine_rating ??
              existingVessel.vesselDetails?.main_engine,
            main_engine_rating:
              update_vessel_details.main_engine_rating ??
              existingVessel.vesselDetails?.main_engine_rating,
            main_engine_actual_rating:
              update_vessel_details.main_engine_actual_rating ??
              existingVessel.vesselDetails?.main_engine_actual_rating,
            model_serial_no:
              update_vessel_details.model_serial_no ??
              existingVessel.vesselDetails?.model_serial_no,
            estimated_fuel_consumption:
              update_vessel_details.estimated_fuel_consumption ??
              existingVessel.vesselDetails?.estimated_fuel_consumption,
            bow_thrusters:
              update_vessel_details.bow_thrusters ??
              existingVessel.vesselDetails?.bow_thrusters,
            propeller:
              update_vessel_details.propeller ??
              existingVessel.vesselDetails?.propeller,
            call_sign:
              update_vessel_details.call_sign ??
              existingVessel.vesselDetails?.call_sign,
            imo_no:
              update_vessel_details.imo_no ??
              existingVessel.vesselDetails?.imo_no,
            mmsi_no:
              update_vessel_details.mmsi_no ??
              existingVessel.vesselDetails?.mmsi_no,
            maiden_voyage: update_vessel_details.maiden_voyage
              ? new Date(
                  update_vessel_details.maiden_voyage ??
                    existingVessel.vesselDetails?.maiden_voyage,
                )
              : existingVessel.vesselDetails?.maiden_voyage,
            min_main_engine_rating:
              update_vessel_details.min_main_engine_rating ??
              existingVessel.vesselDetails?.min_main_engine_rating,
            max_main_engine_rating:
              update_vessel_details.max_main_engine_rating ??
              existingVessel.vesselDetails?.max_main_engine_rating,
            auxillary_engine_1_rating:
              update_vessel_details.auxillary_engine_1_rating ??
              existingVessel.vesselDetails?.auxillary_engine_1_rating,
            auxillary_engine_2_rating:
              update_vessel_details.auxillary_engine_2_rating ??
              existingVessel.vesselDetails?.auxillary_engine_2_rating,
            auxillary_engine_3_rating:
              update_vessel_details.auxillary_engine_3_rating ??
              existingVessel.vesselDetails?.auxillary_engine_3_rating,
            generator_set_rating:
              update_vessel_details.generator_set_rating ??
              existingVessel.vesselDetails?.generator_set_rating,
            crane_rating: update_vessel_details.crane_rating ?? existingVessel,
            is_coupled_generator:
              update_vessel_details.is_coupled_generator ??
              existingVessel.vesselDetails?.is_coupled_generator,
            min_service_knots:
              update_vessel_details.min_service_knots ??
              existingVessel.vesselDetails?.min_service_knots,
            max_service_knots:
              update_vessel_details.max_service_knots ??
              existingVessel.vesselDetails?.max_service_knots,
            bank_account_number:
              update_vessel_details.bank_account_number ??
              existingVessel.vesselDetails?.bank_account_number,
            bank_account_name:
              update_vessel_details.bank_account_name ??
              existingVessel.vesselDetails?.bank_account_name,
          },
        },
        updated_by: user.id,
      },
    });

    const userName = `${requestUser.employee.person?.first_name} ${requestUser.employee.person?.last_name}`;
    const userPosition = requestUser.employee.position?.name;

    return {
      status: 'success',
      message: 'Vessel updated successfully',
      vessel,
      updated_by: `${userName} - ${userPosition}`,
    };
  }
}
