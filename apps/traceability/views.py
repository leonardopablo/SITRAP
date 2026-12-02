from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, PolymorphicProxySerializer, extend_schema
from rest_framework import generics, serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.errors import ErrorSerializer
from apps.sync.commands import dispatch
from apps.sync.serializers import OperationResultSerializer
from apps.traceability.commands import TransferCreateCommand, TransferUpdateCommand
from apps.traceability.lifecycle import TransferSendCommand
from apps.traceability.lot_trace import display_name
from apps.traceability.physical import TransferPickupCommand, TransferReceiveCommand
from apps.traceability.reads import lot_data, scoped_lots, scoped_transfers, timeline, transfer_data
from apps.traceability.revision import TransferCancelCommand, TransferReviseCommand
from apps.traceability.serializers import (
    LotListSerializer,
    LotSerializer,
    TimelineSerializer,
    TransferDetailSerializer,
    TransferSerializer,
)


class TransferReceipt(OperationResultSerializer):
    result = TransferSerializer()


def named_transfers(actor):
    return scoped_transfers(actor).select_related(
        "current_version__origin",
        "current_version__destination",
        "current_version__driver",
        "current_version__receiver",
    )


def named_transfer_data(transfer, actor):
    version = transfer.current_version
    return {
        **transfer_data(transfer, actor),
        "origin_name": version.origin.name if version else None,
        "destination_name": version.destination.name if version else None,
        "driver_name": display_name(version.driver) if version else None,
        "receiver_name": display_name(version.receiver) if version else None,
    }


def command_responses():
    error = PolymorphicProxySerializer(
        component_name="TransferCommandError",
        serializers=[OperationResultSerializer, ErrorSerializer],
        resource_type_field_name=None,
    )
    return {
        200: TransferReceipt,
        202: OperationResultSerializer,
        401: ErrorSerializer,
        403: ErrorSerializer,
        404: ErrorSerializer,
        409: error,
        422: error,
    }


@extend_schema(parameters=[
    OpenApiParameter("code", str, description="Filtrar por parte del código de lote."),
    OpenApiParameter("date", OpenApiTypes.DATE, description="Fecha del ordeño."),
])
class LotsView(generics.ListAPIView):
    serializer_class = LotListSerializer

    def get_queryset(self):
        queryset = scoped_lots(self.request.user).select_related(
            "production__center", "production__milking__turn"
        )
        code = self.request.query_params.get("code", "").strip()
        if code:
            queryset = queryset.filter(code__icontains=code[:48])
        date = self.request.query_params.get("date")
        if date:
            queryset = queryset.filter(
                production__milking__date=serializers.DateField().run_validation(date)
            )
        return queryset.order_by("-created_at", "id")

    def list(self, request, *args, **kwargs):
        page = self.paginate_queryset(self.get_queryset())
        return self.get_paginated_response(
            self.get_serializer([
                {
                    **lot_data(item),
                    "center_name": item.production.center.name,
                    "turn_name": item.production.milking.turn.name,
                }
                for item in page
            ], many=True).data
        )


class LotDetailView(generics.RetrieveAPIView):
    serializer_class = LotSerializer

    def get_queryset(self):
        return scoped_lots(self.request.user)

    def retrieve(self, request, *args, **kwargs):
        return Response(LotSerializer(lot_data(self.get_object())).data)


@extend_schema(
    parameters=[
        OpenApiParameter(
            "state",
            str,
            description="Filtrar por estado exacto de la entrega.",
            enum=["BORRADOR", "PENDIENTE_RECOGIDA", "EN_CAMINO", "RECIBIDO", "CANCELADO"],
        )
    ]
)
class TransfersView(generics.ListAPIView):
    @extend_schema(request=TransferCreateCommand, responses=command_responses())
    def post(self, request):
        body, status = dispatch(request.user, request.data, fixed_type="TRANSFER_CREATE")
        return Response(body, status=status)

    serializer_class = TransferDetailSerializer

    def get_queryset(self):
        queryset = named_transfers(self.request.user)
        state = self.request.query_params.get("state", "").strip()
        if state:
            queryset = queryset.filter(state=state)
        return queryset.order_by("code", "id")

    def list(self, request, *args, **kwargs):
        page = self.paginate_queryset(self.get_queryset())
        return self.get_paginated_response(
            self.get_serializer(
                [named_transfer_data(item, request.user) for item in page], many=True
            ).data
        )


class TransferDetailView(generics.RetrieveAPIView):
    @extend_schema(request=TransferUpdateCommand, responses=command_responses())
    def patch(self, request, pk):
        body, status = dispatch(
            request.user, request.data, fixed_type="TRANSFER_UPDATE", entity_id=pk
        )
        return Response(body, status=status)

    serializer_class = TransferDetailSerializer

    def get_queryset(self):
        return named_transfers(self.request.user)

    def retrieve(self, request, *args, **kwargs):
        return Response(self.get_serializer(named_transfer_data(self.get_object(), request.user)).data)


class TimelineView(TransferDetailView):
    http_method_names = ["get", "head", "options"]

    @extend_schema(responses=TimelineSerializer(many=True))
    def get(self, request, *args, **kwargs):
        return Response(TimelineSerializer(timeline(self.get_object()), many=True).data)


class SendTransferView(APIView):
    @extend_schema(request=TransferSendCommand, responses=command_responses())
    def post(self, request, pk):
        body, status = dispatch(
            request.user, request.data, fixed_type="TRANSFER_SEND", entity_id=pk
        )
        return Response(body, status=status)


class ReviseTransferView(APIView):
    @extend_schema(request=TransferReviseCommand, responses=command_responses())
    def post(self, request, pk):
        body, status = dispatch(
            request.user, request.data, fixed_type="TRANSFER_REVISE", entity_id=pk
        )
        return Response(body, status=status)


class CancelTransferView(APIView):
    @extend_schema(request=TransferCancelCommand, responses=command_responses())
    def post(self, request, pk):
        body, status = dispatch(
            request.user, request.data, fixed_type="TRANSFER_CANCEL", entity_id=pk
        )
        return Response(body, status=status)


class PickupTransferView(APIView):
    @extend_schema(request=TransferPickupCommand, responses=command_responses())
    def post(self, request, pk):
        body, status = dispatch(
            request.user, request.data, fixed_type="TRANSFER_PICKUP", entity_id=pk
        )
        return Response(body, status=status)


class ReceiveTransferView(APIView):
    @extend_schema(request=TransferReceiveCommand, responses=command_responses())
    def post(self, request, pk):
        body, status = dispatch(
            request.user, request.data, fixed_type="TRANSFER_RECEIVE", entity_id=pk
        )
        return Response(body, status=status)
